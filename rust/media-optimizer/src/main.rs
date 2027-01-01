use image::{ImageReader, imageops::FilterType};
use serde::Serialize;
use std::env;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Serialize)]
struct Output {
    kind: String,
    mime: String,
    filename: String,
    width: u32,
    height: u32,
    bytes: u64,
    poster: Option<String>,
    duration: Option<f64>,
}

type Res = std::result::Result<Output, String>;

fn main() {
    let args: Vec<String> = env::args().collect();
    if args.len() < 4 {
        eprintln!("usage: media-optimizer <input> <output_dir> <kind:image|video|auto>");
        std::process::exit(2);
    }
    let input = PathBuf::from(&args[1]);
    let out_dir = PathBuf::from(&args[2]);
    let kind_arg = args[3].as_str();
    if let Err(e) = std::fs::create_dir_all(&out_dir) {
        eprintln!("create output dir: {}", e);
        std::process::exit(1);
    }

    let detected = if kind_arg == "auto" {
        let mime = mime_of(&input);
        if mime.starts_with("video/") { "video" } else { "image" }
    } else {
        kind_arg
    };

    let res: Res = if detected == "video" {
        process_video(&input, &out_dir)
    } else {
        process_image(&input, &out_dir)
    };

    match res {
        Ok(o) => println!("{}", serde_json::to_string(&o).unwrap()),
        Err(e) => {
            eprintln!("{}", e);
            std::process::exit(1);
        }
    }
}

fn mime_of(p: &Path) -> String {
    let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
    match ext.as_str() {
        "mp4" | "mov" | "mkv" | "webm" | "avi" | "m4v" => "video/mp4".to_string(),
        "jpg" | "jpeg" => "image/jpeg".to_string(),
        "png" => "image/png".to_string(),
        "webp" => "image/webp".to_string(),
        "gif" => "image/gif".to_string(),
        _ => "application/octet-stream".to_string(),
    }
}

fn uid() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let t = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
    format!("{}-{:x}", t, t % 0xffff)
}

fn process_image(input: &Path, out_dir: &Path) -> Res {
    let img = ImageReader::open(input)
        .map_err(|e| format!("could not open image: {}", e))?
        .decode()
        .map_err(|e| format!("could not read image: {}", e))?;
    let img = img.resize(2400, 2400, FilterType::Lanczos3);
    let rgba = img.to_rgba8();
    let (w, h) = (rgba.width(), rgba.height());
    let enc = webp::Encoder::from_rgba(&rgba, w, h);
    let webp = enc.encode(92.0);
    let filename = format!("{}.webp", uid());
    let out_path = out_dir.join(&filename);
    std::fs::write(&out_path, &*webp).map_err(|e| format!("write failed: {}", e))?;
    let bytes = std::fs::metadata(&out_path).map(|m| m.len()).unwrap_or(0);
    Ok(Output {
        kind: "image".to_string(),
        mime: "image/webp".to_string(),
        filename,
        width: w,
        height: h,
        bytes,
        poster: None,
        duration: None,
    })
}

fn ffprobe_duration(input: &Path) -> Option<f64> {
    let out = Command::new("ffprobe")
        .args(["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1"])
        .arg(input)
        .output()
        .ok()?;
    let s = String::from_utf8_lossy(&out.stdout);
    s.trim().parse::<f64>().ok()
}

fn ffprobe_dims(input: &Path) -> Option<(u32, u32)> {
    let out = Command::new("ffprobe")
        .args(["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x"])
        .arg(input)
        .output()
        .ok()?;
    let s = String::from_utf8_lossy(&out.stdout);
    let parts: Vec<&str> = s.trim().split('x').collect();
    if parts.len() == 2 {
        Some((parts[0].parse().ok()?, parts[1].parse().ok()?))
    } else {
        None
    }
}

fn process_video(input: &Path, out_dir: &Path) -> Res {
    let duration = ffprobe_duration(input);
    let (w, h) = ffprobe_dims(input).unwrap_or((0, 0));
    let stem = uid();
    let filename = format!("{}.mp4", stem);
    let out_path = out_dir.join(&filename);
    let status = Command::new("ffmpeg")
        .args(["-y", "-i"])
        .arg(input)
        .args(["-vf", "scale='min(1920,iw)':-2", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"])
        .arg(&out_path)
        .status()
        .map_err(|e| format!("ffmpeg failed to run: {}", e))?;
    if !status.success() {
        return Err("ffmpeg could not convert the video.".to_string());
    }
    // thumbnail at 1s
    let poster_name = format!("{}-poster.webp", stem);
    let poster_path = out_dir.join(&poster_name);
    let _ = Command::new("ffmpeg")
        .args(["-y", "-ss", "1", "-i"])
        .arg(input)
        .args(["-frames:v", "1", "-vf", "scale='min(960,iw)':-2"])
        .arg(&poster_path.with_extension("jpg"))
        .status();
    // convert poster jpg to webp via image crate if exists
    let jpg_poster = poster_path.with_extension("jpg");
    let poster_final = if jpg_poster.exists() {
        if let Ok(img) = ImageReader::open(&jpg_poster).and_then(|r| r.decode().map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))) {
            let rgba = img.to_rgba8();
            let (pw, ph) = (rgba.width(), rgba.height());
            let enc = webp::Encoder::from_rgba(&rgba, pw, ph);
            let webp = enc.encode(90.0);
            let _ = std::fs::write(&poster_path, &*webp);
            let _ = std::fs::remove_file(&jpg_poster);
            Some(poster_name)
        } else {
            // keep jpg name
            let jpg_name = format!("{}-poster.jpg", stem);
            Some(jpg_name)
        }
    } else {
        None
    };

    let bytes = std::fs::metadata(&out_path).map(|m| m.len()).unwrap_or(0);
    Ok(Output {
        kind: "video".to_string(),
        mime: "video/mp4".to_string(),
        filename,
        width: w,
        height: h,
        bytes,
        poster: poster_final,
        duration,
    })
}
