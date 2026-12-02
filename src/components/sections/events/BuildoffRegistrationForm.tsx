'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';

const IITD_EMAIL_REGEX = /^[^\s@]+@([a-zA-Z0-9-]+\.)*iitd\.ac\.in$/i;
const TEN_DIGIT_MOBILE_REGEX = /^\d{10}$/;
const ENTRY_NUMBER_REGEX = /^[0-9]{4}[A-Za-z]{2,3}[A-Za-z0-9]{4,5}$/;

type MemberInput = { name: string; entryNumber: string };

function mapSubmissionError(
  error: { message?: string; code?: string } | null,
  members: MemberInput[]
): { banner: string; fieldErrors: Record<string, string> } {
  const raw = error?.message ?? '';
  const code = error?.code ?? '';

  if (raw.includes('DUPLICATE_CAPTAIN_EMAIL')) {
    return {
      banner: 'This captain email is already registered with another team.',
      fieldErrors: {
        captainEmail: 'This IIT Delhi email is already registered with another team.',
      },
    };
  }

  if (raw.includes('DUPLICATE_CAPTAIN_ENTRY:')) {
    const entry = raw.split('DUPLICATE_CAPTAIN_ENTRY:')[1]?.trim();
    return {
      banner: `Entry number ${entry} is already registered with another team.`,
      fieldErrors: {
        captainEntryNumber: 'This entry number is already part of another registered team.',
      },
    };
  }

  if (raw.includes('DUPLICATE_MEMBER_ENTRY:')) {
    const entry = raw.split('DUPLICATE_MEMBER_ENTRY:')[1]?.trim().toUpperCase();
    const matchIndex = members.findIndex((m) => m.entryNumber.trim().toUpperCase() === entry);
    const fieldErrors: Record<string, string> = {};
    if (matchIndex !== -1) {
      fieldErrors[`member_${matchIndex}_entryNumber`] =
        'This entry number is already part of another registered team.';
    }
    return {
      banner: `Member entry number ${entry} is already registered with another team. Each student can only join one team.`,
      fieldErrors,
    };
  }

  if (raw.includes('INVALID_TEAM_SIZE') || raw.includes('INVALID_MEMBERS')) {
    return {
      banner: 'A team must have between 3 and 5 members (including the captain).',
      fieldErrors: {},
    };
  }

  if (raw.includes('MISSING_MEMBER_FIELDS')) {
    return {
      banner: 'Please fill in the name and entry number for all team members.',
      fieldErrors: {},
    };
  }

  // Fallback for race-condition Postgres unique constraint violations
  if (code === '23505' || raw.toLowerCase().includes('duplicate key')) {
    if (raw.includes('captain_email')) {
      return {
        banner: 'This captain email is already registered with another team.',
        fieldErrors: { captainEmail: 'This email is already registered.' },
      };
    }
    return {
      banner:
        'One of the entered email addresses or entry numbers is already registered with another team.',
      fieldErrors: {},
    };
  }

  // Network / offline errors
  if (raw.toLowerCase().includes('failed to fetch') || raw.toLowerCase().includes('network')) {
    return {
      banner: 'Unable to connect right now. Please check your internet connection and try again.',
      fieldErrors: {},
    };
  }

  // Generic safe fallback — never expose raw SQL/Supabase internals
  return {
    banner:
      'We could not complete your registration right now. Please verify your details and try again, or contact the student coordinator if this persists.',
    fieldErrors: {},
  };
}

export default function BuildoffRegistrationForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [teamSize, setTeamSize] = useState<number>(3);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedTeamName, setSubmittedTeamName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [teamName, setTeamName] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainEmail, setCaptainEmail] = useState('');
  const [captainEntryNumber, setCaptainEntryNumber] = useState('');
  const [captainMobile, setCaptainMobile] = useState('');
  const [captainAltMobile, setCaptainAltMobile] = useState('');

  const [members, setMembers] = useState<MemberInput[]>([
    { name: '', entryNumber: '' },
    { name: '', entryNumber: '' },
  ]);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleTeamSizeChange = (size: number) => {
    setTeamSize(size);
    const membersNeeded = size - 1;

    setMembers((prev) => {
      const newMembers = [...prev];
      while (newMembers.length < membersNeeded) {
        newMembers.push({ name: '', entryNumber: '' });
      }
      if (newMembers.length > membersNeeded) {
        newMembers.length = membersNeeded;
      }
      return newMembers;
    });

    setFieldErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('member_')) {
          const idx = parseInt(key.split('_')[1], 10);
          if (idx >= membersNeeded) delete next[key];
        }
      });
      return next;
    });
  };

  const handleMemberChange = (index: number, field: 'name' | 'entryNumber', value: string) => {
    setMembers((prev) => {
      const newMembers = [...prev];
      newMembers[index] = { ...newMembers[index], [field]: value };
      return newMembers;
    });
    clearFieldError(`member_${index}_${field}`);
  };

  const validateForm = (): Record<string, string> => {
    const errors: Record<string, string> = {};

    const trimmedTeam = teamName.trim();
    if (!trimmedTeam) {
      errors.teamName = 'Team name is required.';
    } else if (trimmedTeam.length < 2) {
      errors.teamName = 'Team name must be at least 2 characters.';
    }

    const trimmedCaptainName = captainName.trim();
    if (!trimmedCaptainName) {
      errors.captainName = "Captain's name is required.";
    }

    const trimmedEmail = captainEmail.trim();
    if (!trimmedEmail) {
      errors.captainEmail = 'IIT Delhi email is required.';
    } else if (!IITD_EMAIL_REGEX.test(trimmedEmail)) {
      errors.captainEmail = 'Please enter a valid @iitd.ac.in email address.';
    }

    const trimmedCaptainEntry = captainEntryNumber.trim().toUpperCase();
    if (!trimmedCaptainEntry) {
      errors.captainEntryNumber = 'Entry number is required.';
    } else if (!ENTRY_NUMBER_REGEX.test(trimmedCaptainEntry)) {
      errors.captainEntryNumber = 'Enter a valid IIT Delhi entry number (e.g. 2023EE10123).';
    }

    const trimmedMobile = captainMobile.trim();
    if (!trimmedMobile) {
      errors.captainMobile = 'Mobile number is required.';
    } else if (!TEN_DIGIT_MOBILE_REGEX.test(trimmedMobile)) {
      errors.captainMobile = 'Mobile number must be exactly 10 digits.';
    }

    const trimmedAltMobile = captainAltMobile.trim();
    if (trimmedAltMobile) {
      if (!TEN_DIGIT_MOBILE_REGEX.test(trimmedAltMobile)) {
        errors.captainAltMobile = 'Alternate mobile number must be exactly 10 digits.';
      } else if (trimmedAltMobile === trimmedMobile) {
        errors.captainAltMobile = 'Alternate mobile number must differ from the primary number.';
      }
    }

    const seenEntries = new Set<string>();
    if (trimmedCaptainEntry) {
      seenEntries.add(trimmedCaptainEntry);
    }

    members.forEach((member, index) => {
      const mName = member.name.trim();
      const mEntry = member.entryNumber.trim().toUpperCase();

      if (!mName) {
        errors[`member_${index}_name`] = `Member ${index + 2} name is required.`;
      }

      if (!mEntry) {
        errors[`member_${index}_entryNumber`] = `Member ${index + 2} entry number is required.`;
      } else if (!ENTRY_NUMBER_REGEX.test(mEntry)) {
        errors[`member_${index}_entryNumber`] =
          'Enter a valid IIT Delhi entry number (e.g. 2023ME20456).';
      } else if (seenEntries.has(mEntry)) {
        errors[`member_${index}_entryNumber`] =
          'Duplicate entry number — each team member must be unique.';
      } else {
        seenEntries.add(mEntry);
      }
    });

    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage('Please fix the highlighted fields above before submitting.');
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const { error: rpcError } = await supabase!.rpc('register_buildoff_team', {
        p_team_name: teamName.trim(),
        p_captain_name: captainName.trim(),
        p_captain_email: captainEmail.trim().toLowerCase(),
        p_captain_entry_number: captainEntryNumber.trim().toUpperCase(),
        p_captain_mobile: captainMobile.trim(),
        p_captain_alt_mobile: captainAltMobile.trim() || null,
        p_members: members.map((member) => ({
          name: member.name.trim(),
          entry_number: member.entryNumber.trim().toUpperCase(),
        })),
      });

      if (rpcError) {
        console.error('Registration RPC error:', rpcError);
        const mapped = mapSubmissionError(rpcError, members);
        setFieldErrors(mapped.fieldErrors);
        setErrorMessage(mapped.banner);
        return;
      }

      setSubmittedTeamName(teamName.trim());
      setShowSuccessModal(true);

      // Reset form
      setTeamName('');
      setCaptainName('');
      setCaptainEmail('');
      setCaptainEntryNumber('');
      setCaptainMobile('');
      setCaptainAltMobile('');
      setTeamSize(3);
      setMembers([
        { name: '', entryNumber: '' },
        { name: '', entryNumber: '' },
      ]);
      setFieldErrors({});
    } catch (error: unknown) {
      console.error('Unexpected registration error:', error);
      const errObj = error instanceof Error ? { message: error.message } : null;
      const mapped = mapSubmissionError(errObj, members);
      setFieldErrors(mapped.fieldErrors);
      setErrorMessage(mapped.banner);
    } finally {
      setIsLoading(false);
    }
  };

  const labelClass = 'mb-1.5 block text-xs font-semibold tracking-wider text-[#23232A] uppercase';
  const getInputClass = (errorKey: string) =>
    `w-full border bg-white px-4 py-3 text-sm text-[#001A23] placeholder-gray-400 transition-colors focus:ring-1 focus:outline-none ${
      fieldErrors[errorKey]
        ? 'border-red-600 focus:border-red-600 focus:ring-red-600'
        : 'border-gray-300 focus:border-[#23232A] focus:ring-[#23232A]'
    }`;

  return (
    <>
      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
            e.preventDefault();
          }
        }}
        noValidate
        className="space-y-10 text-left"
      >
        {/* 1. TEAM DETAILS */}
        <div className="space-y-5">
          <div className="border-b border-[#E4DFD2] pb-3">
            <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
              01 · Team Details
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#001A23]">Name your team</h2>
          </div>

          <div>
            <label className={labelClass}>Team Name</label>
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => {
                setTeamName(e.target.value);
                clearFieldError('teamName');
              }}
              placeholder="e.g. RoboHawks"
              className={getInputClass('teamName')}
            />
            {fieldErrors.teamName && (
              <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.teamName}</p>
            )}
          </div>
        </div>

        {/* 2. CAPTAIN DETAILS */}
        <div className="space-y-5">
          <div className="border-b border-[#E4DFD2] pb-3">
            <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
              02 · Team Captain
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#001A23]">Primary contact</h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Captain's Name</label>
              <input
                type="text"
                required
                value={captainName}
                onChange={(e) => {
                  setCaptainName(e.target.value);
                  clearFieldError('captainName');
                }}
                placeholder="Full Name"
                className={getInputClass('captainName')}
              />
              {fieldErrors.captainName && (
                <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.captainName}</p>
              )}
            </div>
            <div>
              <label className={labelClass}>IIT Delhi Email</label>
              <input
                type="email"
                required
                value={captainEmail}
                onChange={(e) => {
                  setCaptainEmail(e.target.value);
                  clearFieldError('captainEmail');
                }}
                placeholder="entrynumber@iitd.ac.in"
                className={getInputClass('captainEmail')}
              />
              {fieldErrors.captainEmail && (
                <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.captainEmail}</p>
              )}
            </div>
            <div>
              <label className={labelClass}>Entry Number</label>
              <input
                type="text"
                required
                value={captainEntryNumber}
                onChange={(e) => {
                  setCaptainEntryNumber(e.target.value);
                  clearFieldError('captainEntryNumber');
                }}
                placeholder="e.g. 2023EE10123"
                className={getInputClass('captainEntryNumber')}
              />
              {fieldErrors.captainEntryNumber && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.captainEntryNumber}
                </p>
              )}
            </div>
            <div>
              <label className={labelClass}>Mobile Number</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={captainMobile}
                onChange={(e) => {
                  setCaptainMobile(e.target.value.replace(/\D/g, ''));
                  clearFieldError('captainMobile');
                }}
                placeholder="10-digit mobile number"
                className={getInputClass('captainMobile')}
              />
              {fieldErrors.captainMobile && (
                <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.captainMobile}</p>
              )}
            </div>
            <div>
              <label className={labelClass}>
                Alternate Mobile Number{' '}
                <span className="font-normal text-gray-400 normal-case">(Optional)</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={captainAltMobile}
                onChange={(e) => {
                  setCaptainAltMobile(e.target.value.replace(/\D/g, ''));
                  clearFieldError('captainAltMobile');
                }}
                placeholder="10-digit mobile number"
                className={getInputClass('captainAltMobile')}
              />
              {fieldErrors.captainAltMobile && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.captainAltMobile}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 3. DYNAMIC TEAM MEMBERS */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4DFD2] pb-3">
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
                03 · Team Members
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold text-[#001A23]">
                Add your teammates
              </h2>
            </div>

            <div className="flex items-center">
              {[3, 4, 5].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleTeamSizeChange(size)}
                  className={`border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    teamSize === size
                      ? 'border-[#23232A] bg-[#23232A] text-[#FFC433]'
                      : 'border-[#23232A]/25 bg-white text-[#23232A] hover:bg-[#FAF7EF]'
                  }`}
                >
                  {size} Members
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {members.map((member, index) => (
              <div
                key={index}
                className="grid gap-4 border border-[#E4DFD2] border-l-2 border-l-[#FFC433] bg-[#FAF7EF] p-5 sm:grid-cols-2"
              >
                <div>
                  <label className={labelClass}>Member {index + 2} Name</label>
                  <input
                    type="text"
                    required
                    value={member.name}
                    onChange={(e) => handleMemberChange(index, 'name', e.target.value)}
                    placeholder="Full Name"
                    className={getInputClass(`member_${index}_name`)}
                  />
                  {fieldErrors[`member_${index}_name`] && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors[`member_${index}_name`]}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Member {index + 2} Entry Number</label>
                  <input
                    type="text"
                    required
                    value={member.entryNumber}
                    onChange={(e) => handleMemberChange(index, 'entryNumber', e.target.value)}
                    placeholder="e.g. 2023ME20456"
                    className={getInputClass(`member_${index}_entryNumber`)}
                  />
                  {fieldErrors[`member_${index}_entryNumber`] && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors[`member_${index}_entryNumber`]}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* INLINE ERROR BANNER */}
        {errorMessage && (
          <div
            role="alert"
            className="border-l-4 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {errorMessage}
          </div>
        )}

        {/* SUBMIT BAR */}
        <div className="flex flex-col gap-4 border-t border-[#E4DFD2] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-gray-600">
            Registration fee: <strong className="text-[#001A23]">₹1,000 per team</strong> (payment
            details shared after registration).
          </p>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full shrink-0 bg-[#23232A] px-8 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-60 sm:w-auto"
          >
            {isLoading ? (
              'Processing...'
            ) : (
              <>
                Complete Registration <span className="text-[#FFC433]">→</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* CUSTOM BUILDOFF-THEMED SUCCESS MODAL */}
      {showSuccessModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="registration-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#001A23]/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md border-t-4 border-[#FFC433] bg-[#FAF7EF] p-7 shadow-2xl ring-1 ring-[#E4DFD2] sm:p-9">
            <div className="flex items-center justify-between border-b border-[#E4DFD2] pb-4">
              <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
                CoE-BIRD · BuildOff 2026
              </p>
              <button
                type="button"
                onClick={() => setShowSuccessModal(false)}
                aria-label="Close popup"
                className="text-sm font-bold text-gray-500 transition-colors hover:text-[#23232A]"
              >
                ✕
              </button>
            </div>

            <div className="mt-6">
              <span className="inline-flex h-10 w-10 items-center justify-center bg-[#23232A] text-lg font-bold text-[#FFC433]">
                ✓
              </span>
              <h3
                id="registration-success-title"
                className="mt-4 font-serif text-2xl font-bold text-[#001A23]"
              >
                Thank you for registering for BuildOff 2026
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-gray-600">
                {submittedTeamName ? (
                  <>
                    Team <strong className="text-[#001A23]">{submittedTeamName}</strong> has been
                    registered. We will contact your team captain soon with next steps and payment
                    details for the registration fee.
                  </>
                ) : (
                  'Your team has been registered. We will contact you soon with next steps and payment details.'
                )}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#E4DFD2] pt-5">
              <Link
                href="/events/buildoff"
                className="bg-[#23232A] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black"
              >
                Back to BuildOff 2026 <span className="text-[#FFC433]">→</span>
              </Link>
              <button
                type="button"
                onClick={() => setShowSuccessModal(false)}
                className="border border-[#23232A]/25 bg-white px-5 py-2.5 text-xs font-semibold text-[#23232A] transition-colors hover:border-amber-500 hover:text-amber-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}