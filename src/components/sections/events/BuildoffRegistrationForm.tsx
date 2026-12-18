'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { registerBuildoffTeam, uploadBuildoffIdCard } from '@/lib/supabase/queries';

const IITD_EMAIL_REGEX = /^[^\s@]+@([a-zA-Z0-9-]+\.)*iitd\.ac\.in$/i;
const GENERAL_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEN_DIGIT_MOBILE_REGEX = /^\d{10}$/;
const IITD_ENTRY_NUMBER_REGEX = /^[0-9]{4}[A-Za-z]{2,3}[A-Za-z0-9]{4,5}$/;
const EXTERNAL_ROLL_REGEX = /^[A-Za-z0-9/_-]{3,30}$/;

const MAX_ID_FILE_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_ID_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

type MemberInput = {
  name: string;
  entryNumber: string;
  idFile: File | null;
};

function validateIdCardFile(file: File | null, label: string): string | null {
  if (!file) {
    return `${label} student ID card is required.`;
  }
  if (!ALLOWED_ID_MIME_TYPES.has(file.type)) {
    return 'Only JPG, PNG, or PDF files are accepted.';
  }
  if (file.size > MAX_ID_FILE_BYTES) {
    return 'File size must be 3 MB or less.';
  }
  return null;
}

function mapSubmissionError(
  error: { message?: string; code?: string } | null,
  members: MemberInput[],
  isIitd: boolean
): { banner: string; fieldErrors: Record<string, string> } {
  const raw = error?.message ?? '';
  const code = error?.code ?? '';
  const idLabel = isIitd ? 'entry number' : 'roll / college ID number';

  if (raw.includes('MISSING_COLLEGE_NAME')) {
    return {
      banner: 'Please enter your college or university name.',
      fieldErrors: { collegeName: 'College / university name is required.' },
    };
  }

  if (raw.includes('MISSING_ID_CARD')) {
    return {
      banner: 'Student ID card uploads are required for every team member.',
      fieldErrors: {},
    };
  }

  if (raw.includes('DUPLICATE_CAPTAIN_EMAIL')) {
    return {
      banner: 'This Team Leader email is already registered with another team.',
      fieldErrors: {
        captainEmail: isIitd
          ? 'This IIT Delhi email is already registered with another team.'
          : 'This email is already registered with another team.',
      },
    };
  }

  if (raw.includes('DUPLICATE_CAPTAIN_ENTRY:')) {
    const entry = raw.split('DUPLICATE_CAPTAIN_ENTRY:')[1]?.trim();
    return {
      banner: `Team Leader ${idLabel} ${entry} is already registered with another team from this college.`,
      fieldErrors: {
        captainEntryNumber: `This ${idLabel} is already part of another registered team.`,
      },
    };
  }

  if (raw.includes('DUPLICATE_MEMBER_ENTRY:')) {
    const entry = raw.split('DUPLICATE_MEMBER_ENTRY:')[1]?.trim().toUpperCase();
    const matchIndex = members.findIndex((m) => m.entryNumber.trim().toUpperCase() === entry);
    const fieldErrors: Record<string, string> = {};
    if (matchIndex !== -1) {
      fieldErrors[`member_${matchIndex}_entryNumber`] =
        `This ${idLabel} is already part of another registered team.`;
    }
    return {
      banner: `Member ${idLabel} ${entry} is already registered with another team from this college. Each student can only join one team.`,
      fieldErrors,
    };
  }

  if (raw.includes('INVALID_TEAM_SIZE') || raw.includes('INVALID_MEMBERS')) {
    return {
      banner: 'A team must have between 3 and 5 members (including the Team Leader).',
      fieldErrors: {},
    };
  }

  if (raw.includes('MISSING_MEMBER_FIELDS')) {
    return {
      banner: `Please fill in the name and ${idLabel} for all team members.`,
      fieldErrors: {},
    };
  }

  // Fallback for race-condition Postgres unique constraint violations
  if (code === '23505' || raw.toLowerCase().includes('duplicate key')) {
    if (raw.includes('captain_email')) {
      return {
        banner: 'This Team Leader email is already registered with another team.',
        fieldErrors: { captainEmail: 'This email is already registered.' },
      };
    }
    return {
      banner: `One of the entered email addresses or ${idLabel}s is already registered with another team.`,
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
  const [loadingStep, setLoadingStep] = useState<'idle' | 'uploading' | 'submitting'>('idle');
  const [teamSize, setTeamSize] = useState<number>(3);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedTeamName, setSubmittedTeamName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [fileInputResetKey, setFileInputResetKey] = useState(0);

  const [isIitd, setIsIitd] = useState<boolean>(true);
  const [collegeName, setCollegeName] = useState('');
  const [teamName, setTeamName] = useState('');

  const [captainName, setCaptainName] = useState('');
  const [captainEmail, setCaptainEmail] = useState('');
  const [captainEntryNumber, setCaptainEntryNumber] = useState('');
  const [captainMobile, setCaptainMobile] = useState('');
  const [captainAltMobile, setCaptainAltMobile] = useState('');
  const [captainIdFile, setCaptainIdFile] = useState<File | null>(null);

  const [members, setMembers] = useState<MemberInput[]>([
    { name: '', entryNumber: '', idFile: null },
    { name: '', entryNumber: '', idFile: null },
  ]);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleInstitutionChange = (nextIsIitd: boolean) => {
    if (nextIsIitd === isIitd) return;
    setIsIitd(nextIsIitd);
    setErrorMessage(null);
    setFieldErrors({});
    if (nextIsIitd) {
      setCollegeName('');
      setCaptainIdFile(null);
      setMembers((prev) => prev.map((m) => ({ ...m, idFile: null })));
      setFileInputResetKey((k) => k + 1);
    }
  };

  const handleTeamSizeChange = (size: number) => {
    setTeamSize(size);
    const membersNeeded = size - 1;

    setMembers((prev) => {
      const newMembers = [...prev];
      while (newMembers.length < membersNeeded) {
        newMembers.push({ name: '', entryNumber: '', idFile: null });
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

  const handleMemberFileChange = (index: number, file: File | null) => {
    setMembers((prev) => {
      const newMembers = [...prev];
      newMembers[index] = { ...newMembers[index], idFile: file };
      return newMembers;
    });
    clearFieldError(`member_${index}_idFile`);
  };

  const validateForm = (): Record<string, string> => {
    const errors: Record<string, string> = {};

    if (!isIitd) {
      const trimmedCollege = collegeName.trim();
      if (!trimmedCollege) {
        errors.collegeName = 'College / university name is required.';
      } else if (trimmedCollege.length < 3) {
        errors.collegeName = 'Please enter the full college or university name.';
      }
    }

    const trimmedTeam = teamName.trim();
    if (!trimmedTeam) {
      errors.teamName = 'Team name is required.';
    } else if (trimmedTeam.length < 2) {
      errors.teamName = 'Team name must be at least 2 characters.';
    }

    const trimmedCaptainName = captainName.trim();
    if (!trimmedCaptainName) {
      errors.captainName = "Team Leader's name is required.";
    }

    const trimmedEmail = captainEmail.trim();
    if (!trimmedEmail) {
      errors.captainEmail = isIitd ? 'IIT Delhi email is required.' : 'Email address is required.';
    } else if (isIitd && !IITD_EMAIL_REGEX.test(trimmedEmail)) {
      errors.captainEmail = 'Please enter a valid @iitd.ac.in email address.';
    } else if (!isIitd && !GENERAL_EMAIL_REGEX.test(trimmedEmail)) {
      errors.captainEmail = 'Please enter a valid email address.';
    }

    const trimmedCaptainEntry = captainEntryNumber.trim().toUpperCase();
    if (!trimmedCaptainEntry) {
      errors.captainEntryNumber = isIitd
        ? 'Entry number is required.'
        : 'Roll number / college ID number is required.';
    } else if (isIitd && !IITD_ENTRY_NUMBER_REGEX.test(trimmedCaptainEntry)) {
      errors.captainEntryNumber = 'Enter a valid IIT Delhi entry number (e.g. 2023EE10123).';
    } else if (!isIitd && !EXTERNAL_ROLL_REGEX.test(trimmedCaptainEntry)) {
      errors.captainEntryNumber = 'Use 3–30 alphanumeric characters (letters, numbers, /, -, _).';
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

    if (!isIitd) {
      const capFileError = validateIdCardFile(captainIdFile, "Team Leader's");
      if (capFileError) {
        errors.captainIdFile = capFileError;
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
        errors[`member_${index}_entryNumber`] = isIitd
          ? `Member ${index + 2} entry number is required.`
          : `Member ${index + 2} roll / college ID number is required.`;
      } else if (isIitd && !IITD_ENTRY_NUMBER_REGEX.test(mEntry)) {
        errors[`member_${index}_entryNumber`] =
          'Enter a valid IIT Delhi entry number (e.g. 2023ME20456).';
      } else if (!isIitd && !EXTERNAL_ROLL_REGEX.test(mEntry)) {
        errors[`member_${index}_entryNumber`] =
          'Use 3–30 alphanumeric characters (letters, numbers, /, -, _).';
      } else if (seenEntries.has(mEntry)) {
        errors[`member_${index}_entryNumber`] = isIitd
          ? 'Duplicate entry number — each team member must be unique.'
          : 'Duplicate ID number — each team member must be unique.';
      } else {
        seenEntries.add(mEntry);
      }

      if (!isIitd) {
        const mFileError = validateIdCardFile(member.idFile, `Member ${index + 2}`);
        if (mFileError) {
          errors[`member_${index}_idFile`] = mFileError;
        }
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
      let captainIdCardPath: string | null = null;
      let memberIdCardPaths: (string | null)[] = members.map(() => null);

      if (!isIitd) {
        setLoadingStep('uploading');
        const folderId = crypto.randomUUID();

        const uploadResults = await Promise.all([
          uploadBuildoffIdCard(captainIdFile!, folderId, 'captain'),
          ...members.map((member, idx) =>
            uploadBuildoffIdCard(member.idFile!, folderId, `member_${idx + 2}`)
          ),
        ]);

        const failedUpload = uploadResults.find((res) => res.error || !res.path);
        if (failedUpload) {
          setErrorMessage(
            'Could not upload one or more ID card files. Please check your file format (JPG, PNG, or PDF under 3 MB) and try again.'
          );
          return;
        }

        captainIdCardPath = uploadResults[0].path;
        memberIdCardPaths = uploadResults.slice(1).map((res) => res.path);
      }

      setLoadingStep('submitting');

      const { error: rpcError } = await registerBuildoffTeam({
        teamName: teamName.trim(),
        isIitd,
        collegeName: isIitd ? 'IIT Delhi' : collegeName.trim(),
        captainName: captainName.trim(),
        captainEmail: captainEmail.trim().toLowerCase(),
        captainEntryNumber: captainEntryNumber.trim().toUpperCase(),
        captainMobile: captainMobile.trim(),
        captainAltMobile: captainAltMobile.trim() || null,
        captainIdCardPath,
        members: members.map((member, idx) => ({
          name: member.name.trim(),
          entry_number: member.entryNumber.trim().toUpperCase(),
          id_card_path: memberIdCardPaths[idx],
        })),
      });

      if (rpcError) {
        console.error('Registration RPC error:', rpcError);
        const mapped = mapSubmissionError(rpcError, members, isIitd);
        setFieldErrors(mapped.fieldErrors);
        setErrorMessage(mapped.banner);
        return;
      }

      setSubmittedTeamName(teamName.trim());
      setShowSuccessModal(true);

      // Reset form
      setIsIitd(true);
      setCollegeName('');
      setTeamName('');
      setCaptainName('');
      setCaptainEmail('');
      setCaptainEntryNumber('');
      setCaptainMobile('');
      setCaptainAltMobile('');
      setCaptainIdFile(null);
      setTeamSize(3);
      setMembers([
        { name: '', entryNumber: '', idFile: null },
        { name: '', entryNumber: '', idFile: null },
      ]);
      setFieldErrors({});
      setFileInputResetKey((k) => k + 1);
    } catch (error: unknown) {
      console.error('Unexpected registration error:', error);
      const errObj = error instanceof Error ? { message: error.message } : null;
      const mapped = mapSubmissionError(errObj, members, isIitd);
      setFieldErrors(mapped.fieldErrors);
      setErrorMessage(mapped.banner);
    } finally {
      setIsLoading(false);
      setLoadingStep('idle');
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
        {/* 1. INSTITUTION & TEAM DETAILS */}
        <div className="space-y-5">
          <div className="border-b border-[#E4DFD2] pb-3">
            <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
              01 · Institution & Team Details
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#001A23]">
              Select your college
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Institution">
            {[
              {
                value: true,
                title: 'IIT Delhi',
                fee: '₹1,000 per team',
                details: 'Requires @iitd.ac.in email & entry number',
              },
              {
                value: false,
                title: 'Other College / University',
                fee: '₹2,500 per team',
                details: 'Requires student ID cards for all members',
              },
            ].map((opt) => {
              const active = isIitd === opt.value;
              return (
                <button
                  key={opt.title}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleInstitutionChange(opt.value)}
                  className={`group flex cursor-pointer items-start gap-3 border px-4 py-3.5 text-left transition-all ${
                    active
                      ? 'border-t-2 border-[#23232A] border-t-[#FFC433] bg-[#FAF7EF] shadow-xs'
                      : 'border-[#E4DFD2] bg-white hover:border-gray-400 hover:bg-[#FAF7EF]/50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                      active
                        ? 'border-[#23232A] bg-[#23232A] text-[#FFC433]'
                        : 'border-gray-300 bg-white group-hover:border-gray-400'
                    }`}
                  >
                    {active && <span className="h-1.5 w-1.5 bg-[#FFC433]" />}
                  </span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block text-sm font-semibold text-[#001A23]">{opt.title}</span>
                    <span className="block text-xs font-semibold text-amber-800">{opt.fee}</span>
                    <span className="block text-xs leading-relaxed text-gray-500">
                      {opt.details}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {!isIitd && (
            <div>
              <label className={labelClass}>College / University Name</label>
              <input
                type="text"
                required
                value={collegeName}
                onChange={(e) => {
                  setCollegeName(e.target.value);
                  clearFieldError('collegeName');
                }}
                placeholder="e.g. Delhi Technological University (DTU)"
                className={getInputClass('collegeName')}
              />
              {fieldErrors.collegeName && (
                <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.collegeName}</p>
              )}
            </div>
          )}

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

        {/* 2. TEAM LEADER DETAILS */}
        <div className="space-y-5">
          <div className="border-b border-[#E4DFD2] pb-3">
            <p className="text-xs font-semibold tracking-[0.2em] text-amber-700 uppercase">
              02 · Team Leader
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#001A23]">Primary contact</h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Team Leader&apos;s Name</label>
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
              <label className={labelClass}>{isIitd ? 'IIT Delhi Email' : 'Email Address'}</label>
              <input
                type="email"
                required
                value={captainEmail}
                onChange={(e) => {
                  setCaptainEmail(e.target.value);
                  clearFieldError('captainEmail');
                }}
                placeholder={isIitd ? 'entrynumber@iitd.ac.in' : 'valid communication email'}
                className={getInputClass('captainEmail')}
              />
              {fieldErrors.captainEmail && (
                <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.captainEmail}</p>
              )}
            </div>
            <div>
              <label className={labelClass}>
                {isIitd ? 'Entry Number' : 'Roll Number / College ID'}
              </label>
              <input
                type="text"
                required
                value={captainEntryNumber}
                onChange={(e) => {
                  setCaptainEntryNumber(e.target.value);
                  clearFieldError('captainEntryNumber');
                }}
                placeholder={isIitd ? 'e.g. 2023EE10123' : 'e.g. 2K23/ME/042'}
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

            {!isIitd && (
              <div className="sm:col-span-2">
                <label className={labelClass}>
                  Team Leader&apos;s Student ID Card{' '}
                  <span className="font-normal text-gray-400 normal-case">
                    (JPG, PNG, or PDF · max 3 MB)
                  </span>
                </label>
                <input
                  key={`captain-id-${fileInputResetKey}`}
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(e) => {
                    setCaptainIdFile(e.target.files?.[0] ?? null);
                    clearFieldError('captainIdFile');
                  }}
                  className={`${getInputClass('captainIdFile')} file:mr-4 file:border-0 file:bg-[#23232A] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-black`}
                />
                {fieldErrors.captainIdFile && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {fieldErrors.captainIdFile}
                  </p>
                )}
              </div>
            )}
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

            <div
              className="inline-flex border border-[#E4DFD2] bg-[#FAF7EF] p-1"
              role="radiogroup"
              aria-label="Team size"
            >
              {[3, 4, 5].map((size) => {
                const active = teamSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleTeamSizeChange(size)}
                    className={`cursor-pointer px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'border-b-2 border-[#FFC433] bg-white text-[#001A23] shadow-xs'
                        : 'text-gray-600 hover:text-[#001A23]'
                    }`}
                  >
                    {size} Members
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            {members.map((member, index) => (
              <div
                key={index}
                className="grid gap-4 border border-l-2 border-[#E4DFD2] border-l-[#FFC433] bg-[#FAF7EF] p-5 sm:grid-cols-2"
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
                  <label className={labelClass}>
                    Member {index + 2} {isIitd ? 'Entry Number' : 'Roll / College ID'}
                  </label>
                  <input
                    type="text"
                    required
                    value={member.entryNumber}
                    onChange={(e) => handleMemberChange(index, 'entryNumber', e.target.value)}
                    placeholder={isIitd ? 'e.g. 2023ME20456' : 'e.g. 2K23/EE/118'}
                    className={getInputClass(`member_${index}_entryNumber`)}
                  />
                  {fieldErrors[`member_${index}_entryNumber`] && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors[`member_${index}_entryNumber`]}
                    </p>
                  )}
                </div>

                {!isIitd && (
                  <div className="sm:col-span-2">
                    <label className={labelClass}>
                      Member {index + 2} Student ID Card{' '}
                      <span className="font-normal text-gray-400 normal-case">
                        (JPG, PNG, or PDF · max 3 MB)
                      </span>
                    </label>
                    <input
                      key={`member-${index}-id-${fileInputResetKey}`}
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                      onChange={(e) => handleMemberFileChange(index, e.target.files?.[0] ?? null)}
                      className={`${getInputClass(`member_${index}_idFile`)} file:mr-4 file:border-0 file:bg-[#23232A] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-black`}
                    />
                    {fieldErrors[`member_${index}_idFile`] && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {fieldErrors[`member_${index}_idFile`]}
                      </p>
                    )}
                  </div>
                )}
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
          <div className="space-y-1.5 text-xs text-gray-600">
            <p>
              Registration fee:{' '}
              <strong className="text-[#001A23]">{isIitd ? '₹1,000' : '₹2,500'} per team</strong>,
              non-refundable. Payment details are emailed to the Team Leader after verification.
            </p>
            <p>
              Please check every detail before submitting. Team members, the Team Leader and the
              registered email cannot be changed after registration.
              {!isIitd && ' ID cards are used only to verify eligibility.'} By registering, all
              members agree to the BuildOff 2026 rulebook.
            </p>
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full shrink-0 bg-[#23232A] px-8 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-60 sm:w-auto"
          >
            {isLoading ? (
              loadingStep === 'uploading' ? (
                'Uploading ID Cards...'
              ) : (
                'Registering Team...'
              )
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
                    registered. Once we verify your details, your Team Leader will receive a
                    confirmation email with the payment details for the registration fee.
                  </>
                ) : (
                  'Your team has been registered. Once we verify your details, your Team Leader will receive a confirmation email with the payment details.'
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
