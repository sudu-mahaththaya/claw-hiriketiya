import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { SiteContent, SiteContentExperienceCard, SiteContentVipTier, SiteContentFaqItem } from '../lib/types';
import { useStaff } from './context';
import { Field, Notice, PageHead } from './ui';
import MediaPicker from './MediaPicker';

type Tab = 'experience' | 'tickets' | 'visit' | 'faq';

/**
 * Site content CMS page for staff.
 */
export function ContentPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const [draft, setDraft] = useState<SiteContent | null>(overview.content ?? null);
  const [loaded, setLoaded] = useState(Boolean(overview.content));
  const [tab, setTab] = useState<Tab>('experience');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loaded || !overview.content) return;
    setDraft(overview.content);
    setLoaded(true);
  }, [loaded, overview.content]);

  if (!draft) {
    return (
      <div className="staff-card p-8 text-center">
        <p className="font-display text-3xl font-light">Loading site content…</p>
      </div>
    );
  }

  const updateExperience = (patch: Partial<SiteContent['experience']>) =>
    setDraft((current) => current && { ...current, experience: { ...current.experience, ...patch } });

  const updateTickets = (patch: Partial<SiteContent['tickets']>) =>
    setDraft((current) => current && { ...current, tickets: { ...current.tickets, ...patch } });

  const updateVisit = (patch: Partial<SiteContent['visit']>) =>
    setDraft((current) => current && { ...current, visit: { ...current.visit, ...patch } });

  const moveItem = <T,>(list: T[], index: number, direction: -1 | 1): T[] => {
    const target = index + direction;
    if (target < 0 || target >= list.length) return list;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ content: SiteContent }>('/api/staff/site-content', {
        method: 'PUT',
        body: { content: draft },
      });
      setDraft(result.content);
      await refreshOverview();
      toast('Site content saved. Public pages are updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save site content.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Site content"
        title={
          <>
            Words on the <span className="italic text-[var(--ember)]">site.</span>
          </>
        }
        intro="Edit the public Experience cards, ticket and VIP copy, Visit text and FAQ. Changes go live immediately. Facts that are not verified should stay as a request or direct visitors to WhatsApp."
        actions={
          <button type="submit" form="site-content-form" className="staff-btn staff-btn-primary" disabled={busy}>
            <Save size={15} aria-hidden="true" /> {busy ? 'Saving…' : 'Save content'}
          </button>
        }
      />

      {error && (
        <div className="mt-6">
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-2">
        {(['experience', 'tickets', 'visit', 'faq'] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`staff-btn staff-btn-sm ${tab === item ? 'staff-btn-primary' : 'staff-btn-quiet'}`}
          >
            {item === 'experience' ? 'Experience' : item === 'tickets' ? 'Tickets & VIP' : item === 'visit' ? 'Visit' : 'FAQ'}
          </button>
        ))}
      </div>

      <form id="site-content-form" onSubmit={submit} className="mt-8 flex flex-col gap-8">
        {tab === 'experience' && (
          <>
            <section className="staff-card p-5 sm:p-6">
              <h2 className="font-display text-2xl font-light">Experience section</h2>
              <div className="mt-5 grid gap-5">
                <Field label="Eyebrow" htmlFor="experience-eyebrow">
                  <input
                    id="experience-eyebrow"
                    className="staff-input"
                    value={draft.experience.eyebrow}
                    onChange={(e) => updateExperience({ eyebrow: e.target.value })}
                    maxLength={60}
                  />
                </Field>
                <Field label="Heading" htmlFor="experience-heading" hint="Use a new line where the heading should break.">
                  <textarea
                    id="experience-heading"
                    className="staff-input min-h-[84px]"
                    value={draft.experience.heading}
                    onChange={(e) => updateExperience({ heading: e.target.value })}
                    maxLength={120}
                  />
                </Field>
                <Field label="Lead text" htmlFor="experience-lead">
                  <textarea
                    id="experience-lead"
                    className="staff-input min-h-[100px]"
                    value={draft.experience.lead}
                    onChange={(e) => updateExperience({ lead: e.target.value })}
                    maxLength={400}
                  />
                </Field>
              </div>
            </section>

            <section className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-light">Experience cards</h2>
                <button
                  type="button"
                  className="staff-btn staff-btn-primary staff-btn-sm"
                  onClick={() =>
                    setDraft((current) =>
                      current && {
                        ...current,
                        experience: {
                          ...current.experience,
                          cards: [
                            ...current.experience.cards,
                            {
                              img: '',
                              alt: '',
                              num: `IV · CARD`,
                              title: 'New card',
                              text: 'Describe this part of CLAW.',
                              cta: 'Learn more',
                              href: '#reserve',
                            },
                          ],
                        },
                      },
                    )
                  }
                >
                  <Plus size={14} aria-hidden="true" /> Add card
                </button>
              </div>

              {draft.experience.cards.map((card, index) => (
                <article key={`${card.title}-${index}`} className="staff-card p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">
                      Card {index + 1}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="staff-btn staff-btn-quiet staff-btn-sm"
                        onClick={() =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: moveItem(current.experience.cards, index, -1),
                              },
                            },
                          )
                        }
                        disabled={index === 0}
                        aria-label="Move card up"
                      >
                        <ArrowUp size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="staff-btn staff-btn-quiet staff-btn-sm"
                        onClick={() =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: moveItem(current.experience.cards, index, 1),
                              },
                            },
                          )
                        }
                        disabled={index === draft.experience.cards.length - 1}
                        aria-label="Move card down"
                      >
                        <ArrowDown size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="staff-btn staff-btn-danger staff-btn-sm"
                        onClick={() =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: current.experience.cards.filter((_, itemIndex) => itemIndex !== index),
                              },
                            },
                          )
                        }
                        disabled={draft.experience.cards.length <= 1}
                      >
                        <Trash2 size={13} aria-hidden="true" /> Remove
                      </button>
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="staff-label">Image</p>
                    <div className="mt-2">
                      <MediaPicker
                        value={card.img}
                        onChange={(value) =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: current.experience.cards.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, img: value } : item,
                                ),
                              },
                            },
                          )
                        }
                        label="Experience image"
                      />
                    </div>
                  </div>

                  <div className="mt-5 grid gap-5 md:grid-cols-2">
                    <Field label="Alt text" htmlFor={`experience-alt-${index}`}>
                      <input
                        id={`experience-alt-${index}`}
                        className="staff-input"
                        value={card.alt}
                        onChange={(e) =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: current.experience.cards.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, alt: e.target.value } : item,
                                ),
                              },
                            },
                          )
                        }
                        maxLength={180}
                      />
                    </Field>
                    <Field label="Number label" htmlFor={`experience-num-${index}`}>
                      <input
                        id={`experience-num-${index}`}
                        className="staff-input"
                        value={card.num}
                        onChange={(e) =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: current.experience.cards.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, num: e.target.value } : item,
                                ),
                              },
                            },
                          )
                        }
                        maxLength={40}
                      />
                    </Field>
                    <Field label="Title" htmlFor={`experience-title-${index}`}>
                      <input
                        id={`experience-title-${index}`}
                        className="staff-input"
                        value={card.title}
                        onChange={(e) =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: current.experience.cards.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, title: e.target.value } : item,
                                ),
                              },
                            },
                          )
                        }
                        maxLength={90}
                        required
                      />
                    </Field>
                    <Field label="Button text" htmlFor={`experience-cta-${index}`}>
                      <input
                        id={`experience-cta-${index}`}
                        className="staff-input"
                        value={card.cta}
                        onChange={(e) =>
                          setDraft((current) =>
                            current && {
                              ...current,
                              experience: {
                                ...current.experience,
                                cards: current.experience.cards.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, cta: e.target.value } : item,
                                ),
                              },
                            },
                          )
                        }
                        maxLength={40}
                      />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label="Card text" htmlFor={`experience-text-${index}`}>
                        <textarea
                          id={`experience-text-${index}`}
                          className="staff-input min-h-[90px]"
                          value={card.text}
                          onChange={(e) =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                experience: {
                                  ...current.experience,
                                  cards: current.experience.cards.map((item, itemIndex) =>
                                    itemIndex === index ? { ...item, text: e.target.value } : item,
                                  ),
                                },
                              },
                            )
                          }
                          maxLength={500}
                          required
                        />
                      </Field>
                    </div>
                    <div className="md:col-span-2">
                      <Field label="Link" htmlFor={`experience-href-${index}`} hint="Use a page anchor such as #reserve or a full web address.">
                        <input
                          id={`experience-href-${index}`}
                          className="staff-input"
                          value={card.href}
                          onChange={(e) =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                experience: {
                                  ...current.experience,
                                  cards: current.experience.cards.map((item, itemIndex) =>
                                    itemIndex === index ? { ...item, href: e.target.value } : item,
                                  ),
                                },
                              },
                            )
                          }
                          maxLength={300}
                        />
                      </Field>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {tab === 'tickets' && (
          <>
            <section className="staff-card p-5 sm:p-6">
              <h2 className="font-display text-2xl font-light">Tickets section</h2>
              <div className="mt-5 grid gap-5">
                <Field label="Eyebrow" htmlFor="tickets-eyebrow">
                  <input id="tickets-eyebrow" className="staff-input" value={draft.tickets.eyebrow} onChange={(e) => updateTickets({ eyebrow: e.target.value })} maxLength={60} />
                </Field>
                <Field label="Heading" htmlFor="tickets-heading" hint="Use a new line where the heading should break.">
                  <textarea id="tickets-heading" className="staff-input min-h-[84px]" value={draft.tickets.heading} onChange={(e) => updateTickets({ heading: e.target.value })} maxLength={140} />
                </Field>
                <Field label="Lead text" htmlFor="tickets-lead">
                  <textarea id="tickets-lead" className="staff-input min-h-[100px]" value={draft.tickets.lead} onChange={(e) => updateTickets({ lead: e.target.value })} maxLength={500} />
                </Field>
                <Field label="Phase one title" htmlFor="tickets-phase-one-title">
                  <input id="tickets-phase-one-title" className="staff-input" value={draft.tickets.phaseOneTitle} onChange={(e) => updateTickets({ phaseOneTitle: e.target.value })} maxLength={90} />
                </Field>
                <Field label="Phase one text" htmlFor="tickets-phase-one-text" hint="The current night and ticket status are added automatically after this text.">
                  <textarea id="tickets-phase-one-text" className="staff-input min-h-[80px]" value={draft.tickets.phaseOneText} onChange={(e) => updateTickets({ phaseOneText: e.target.value })} maxLength={240} />
                </Field>
                <Field label="Phase two title" htmlFor="tickets-phase-two-title">
                  <input id="tickets-phase-two-title" className="staff-input" value={draft.tickets.phaseTwoTitle} onChange={(e) => updateTickets({ phaseTwoTitle: e.target.value })} maxLength={90} />
                </Field>
                <Field label="Phase two text" htmlFor="tickets-phase-two-text">
                  <textarea id="tickets-phase-two-text" className="staff-input min-h-[80px]" value={draft.tickets.phaseTwoText} onChange={(e) => updateTickets({ phaseTwoText: e.target.value })} maxLength={240} />
                </Field>
              </div>
            </section>

            <section className="staff-card p-5 sm:p-6">
              <h2 className="font-display text-2xl font-light">VIP tables</h2>
              <div className="mt-5 grid gap-5">
                <Field label="VIP eyebrow" htmlFor="tickets-vip-eyebrow">
                  <input id="tickets-vip-eyebrow" className="staff-input" value={draft.tickets.vipEyebrow} onChange={(e) => updateTickets({ vipEyebrow: e.target.value })} maxLength={60} />
                </Field>
                <Field label="VIP heading" htmlFor="tickets-vip-heading">
                  <input id="tickets-vip-heading" className="staff-input" value={draft.tickets.vipHeading} onChange={(e) => updateTickets({ vipHeading: e.target.value })} maxLength={140} />
                </Field>
              </div>

              <div className="mt-6 flex flex-col gap-4">
                {draft.tickets.vipTiers.map((tier, index) => (
                  <article key={`${tier.title}-${index}`} className="border border-[var(--gold)]/60 bg-[var(--panel)] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">VIP tier {index + 1}</p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className="staff-btn staff-btn-quiet staff-btn-sm"
                          onClick={() =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                tickets: {
                                  ...current.tickets,
                                  vipTiers: moveItem(current.tickets.vipTiers, index, -1),
                                },
                              },
                            )
                          }
                          disabled={index === 0}
                          aria-label="Move tier up"
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="staff-btn staff-btn-quiet staff-btn-sm"
                          onClick={() =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                tickets: {
                                  ...current.tickets,
                                  vipTiers: moveItem(current.tickets.vipTiers, index, 1),
                                },
                              },
                            )
                          }
                          disabled={index === draft.tickets.vipTiers.length - 1}
                          aria-label="Move tier down"
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="staff-btn staff-btn-danger staff-btn-sm"
                          onClick={() =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                tickets: {
                                  ...current.tickets,
                                  vipTiers: current.tickets.vipTiers.filter((_, itemIndex) => itemIndex !== index),
                                },
                              },
                            )
                          }
                          disabled={draft.tickets.vipTiers.length <= 1}
                        >
                          <Trash2 size={13} aria-hidden="true" /> Remove
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-4">
                      <Field label="Title" htmlFor={`vip-title-${index}`}>
                        <input
                          id={`vip-title-${index}`}
                          className="staff-input"
                          value={tier.title}
                          onChange={(e) =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                tickets: {
                                  ...current.tickets,
                                  vipTiers: current.tickets.vipTiers.map((item, itemIndex) =>
                                    itemIndex === index ? { ...item, title: e.target.value } : item,
                                  ),
                                },
                              },
                            )
                          }
                          maxLength={90}
                          required
                        />
                      </Field>
                      <Field label="Text" htmlFor={`vip-text-${index}`}>
                        <textarea
                          id={`vip-text-${index}`}
                          className="staff-input min-h-[80px]"
                          value={tier.text}
                          onChange={(e) =>
                            setDraft((current) =>
                              current && {
                                ...current,
                                tickets: {
                                  ...current.tickets,
                                  vipTiers: current.tickets.vipTiers.map((item, itemIndex) =>
                                    itemIndex === index ? { ...item, text: e.target.value } : item,
                                  ),
                                },
                              },
                            )
                          }
                          maxLength={300}
                          required
                        />
                      </Field>
                    </div>
                  </article>
                ))}
                <button
                  type="button"
                  className="staff-btn staff-btn-quiet staff-btn-sm self-start"
                  onClick={() =>
                    setDraft((current) =>
                      current && {
                        ...current,
                        tickets: {
                          ...current.tickets,
                          vipTiers: [...current.tickets.vipTiers, { title: 'New VIP option', text: 'Describe this option.' }],
                        },
                      },
                    )
                  }
                >
                  <Plus size={14} aria-hidden="true" /> Add VIP tier
                </button>
              </div>

              <Field label="VIP note" htmlFor="tickets-vip-note">
                <textarea
                  id="tickets-vip-note"
                  className="staff-input min-h-[80px]"
                  value={draft.tickets.vipNote}
                  onChange={(e) => updateTickets({ vipNote: e.target.value })}
                  maxLength={300}
                />
              </Field>
            </section>
          </>
        )}

        {tab === 'visit' && (
          <section className="staff-card p-5 sm:p-6">
            <h2 className="font-display text-2xl font-light">Visit and reservations</h2>
            <div className="mt-5 grid gap-5">
              <Field label="Eyebrow" htmlFor="visit-eyebrow">
                <input id="visit-eyebrow" className="staff-input" value={draft.visit.eyebrow} onChange={(e) => updateVisit({ eyebrow: e.target.value })} maxLength={60} />
              </Field>
              <Field label="Heading" htmlFor="visit-heading">
                <input id="visit-heading" className="staff-input" value={draft.visit.heading} onChange={(e) => updateVisit({ heading: e.target.value })} maxLength={120} />
              </Field>
              <Field label="Lead text" htmlFor="visit-lead">
                <textarea id="visit-lead" className="staff-input min-h-[100px]" value={draft.visit.lead} onChange={(e) => updateVisit({ lead: e.target.value })} maxLength={500} />
              </Field>
              <Field label="Hours text" htmlFor="visit-hours">
                <textarea id="visit-hours" className="staff-input min-h-[80px]" value={draft.visit.hoursText} onChange={(e) => updateVisit({ hoursText: e.target.value })} maxLength={240} />
              </Field>
            </div>
            <p className="mt-5 text-xs leading-relaxed text-[var(--ink)]/55">
              WhatsApp, email, phone and map details are managed in Settings so they stay consistent everywhere.
            </p>
          </section>
        )}

        {tab === 'faq' && (
          <section className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-light">Frequently asked questions</h2>
              <button
                type="button"
                className="staff-btn staff-btn-primary staff-btn-sm"
                onClick={() =>
                  setDraft((current) =>
                    current && {
                      ...current,
                      faq: [...current.faq, { q: 'New question', a: 'Answer this question clearly.' }],
                    },
                  )
                }
              >
                <Plus size={14} aria-hidden="true" /> Add question
              </button>
            </div>

            {draft.faq.map((item, index) => (
              <article key={`${item.q}-${index}`} className="staff-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">Question {index + 1}</p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="staff-btn staff-btn-quiet staff-btn-sm"
                      onClick={() =>
                        setDraft((current) =>
                          current && {
                            ...current,
                            faq: moveItem(current.faq, index, -1) as SiteContentFaqItem[],
                          },
                        )
                      }
                      disabled={index === 0}
                      aria-label="Move question up"
                    >
                      <ArrowUp size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="staff-btn staff-btn-quiet staff-btn-sm"
                      onClick={() =>
                        setDraft((current) =>
                          current && {
                            ...current,
                            faq: moveItem(current.faq, index, 1) as SiteContentFaqItem[],
                          },
                        )
                      }
                      disabled={index === draft.faq.length - 1}
                      aria-label="Move question down"
                    >
                      <ArrowDown size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="staff-btn staff-btn-danger staff-btn-sm"
                      onClick={() =>
                        setDraft((current) =>
                          current && {
                            ...current,
                            faq: current.faq.filter((_, itemIndex) => itemIndex !== index),
                          },
                        )
                      }
                      disabled={draft.faq.length <= 1}
                    >
                      <Trash2 size={13} aria-hidden="true" /> Remove
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid gap-5">
                  <Field label="Question" htmlFor={`faq-q-${index}`}>
                    <input
                      id={`faq-q-${index}`}
                      className="staff-input"
                      value={item.q}
                      onChange={(e) =>
                        setDraft((current) =>
                          current && {
                            ...current,
                            faq: current.faq.map((faqItem, itemIndex) =>
                              itemIndex === index ? { ...faqItem, q: e.target.value } : faqItem,
                            ),
                          },
                        )
                      }
                      maxLength={180}
                      required
                    />
                  </Field>
                  <Field label="Answer" htmlFor={`faq-a-${index}`}>
                    <textarea
                      id={`faq-a-${index}`}
                      className="staff-input min-h-[100px]"
                      value={item.a}
                      onChange={(e) =>
                        setDraft((current) =>
                          current && {
                            ...current,
                            faq: current.faq.map((faqItem, itemIndex) =>
                              itemIndex === index ? { ...faqItem, a: e.target.value } : faqItem,
                            ),
                          },
                        )
                      }
                      maxLength={1200}
                      required
                    />
                  </Field>
                </div>
              </article>
            ))}
          </section>
        )}
      </form>
    </div>
  );
}
