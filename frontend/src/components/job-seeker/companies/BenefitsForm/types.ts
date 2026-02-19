// Values for individual benefit questions: 1=Yes, 0=No, 2=Not Sure, null=Not answered
export type BenefitValue = 0 | 1 | 2 | null;

export interface BenefitsFormData {
    // Step 1 - Role Details
    jobTitle: string;
    jobRoleId: number | null;
    designation: string;
    department: string;
    officeLocation: string;
    totalExperienceYears: number;
    totalCompanyExperience: number;
    gender: string;
    employmentType: string;
    currentlyWorking: boolean;
    startDate: string;
    endDate: string;

    // Step 2 - Benefits Rating
    overallBenefitsRating: number;
    experienceText: string;

    // Step 3 - Benefits Offered (Yes/No/Not Sure for each)
    benChildCareFacility: BenefitValue;
    benOfficeCabShuttle: BenefitValue;
    benCafeteria: BenefitValue;
    benFestivalGifts: BenefitValue;
    benOfficeGym: BenefitValue;
    benPerformanceBonus: BenefitValue;
    benMobileBillReimb: BenefitValue;
    benAnnualHealthCheck: BenefitValue;
    benLifeInsurance: BenefitValue;
    benHealthInsurance: BenefitValue;
    benGymMembership: BenefitValue;
    benInternationalOnsite: BenefitValue;
    benSoftskillTraining: BenefitValue;
    benRewardsRecognition: BenefitValue;
    benProfDegreeAssist: BenefitValue;

    // Step 4 - Consent
    isAnonymous: boolean;
    isConsent: boolean;
}

export interface BenefitItem {
    key: keyof BenefitsFormData;
    label: string;
    emoji: string;
    category: string;
}

export const BENEFITS_LIST: BenefitItem[] = [
    // Office Perks
    { key: 'benChildCareFacility', label: 'Child care facility', emoji: '🧸', category: 'Office Perks' },
    { key: 'benOfficeCabShuttle', label: 'Office cab/shuttle', emoji: '🚐', category: 'Office Perks' },
    { key: 'benCafeteria', label: 'Cafeteria', emoji: '😋', category: 'Office Perks' },
    { key: 'benFestivalGifts', label: 'Gifts on festivals', emoji: '🎁', category: 'Office Perks' },
    { key: 'benOfficeGym', label: 'Office gym', emoji: '💪', category: 'Office Perks' },

    // Financial Benefits
    { key: 'benPerformanceBonus', label: 'Performance bonus', emoji: '📊', category: 'Financial Benefits' },
    { key: 'benMobileBillReimb', label: 'Mobile bill reimbursements', emoji: '📱', category: 'Financial Benefits' },
    { key: 'benAnnualHealthCheck', label: 'Annual health checkup', emoji: '🏥', category: 'Financial Benefits' },

    // Health & Insurance
    { key: 'benLifeInsurance', label: 'Life insurance', emoji: '🛡️', category: 'Health & Insurance' },
    { key: 'benHealthInsurance', label: 'Health insurance', emoji: '🏥', category: 'Health & Insurance' },
    { key: 'benGymMembership', label: 'Gym membership', emoji: '🏋️', category: 'Health & Insurance' },

    // Professional Support & Learning
    { key: 'benInternationalOnsite', label: 'International/On-site exposure', emoji: '🌍', category: 'Professional Support & Learning' },
    { key: 'benSoftskillTraining', label: 'Job/Soft skill training', emoji: '🌱', category: 'Professional Support & Learning' },
    { key: 'benRewardsRecognition', label: 'Rewards & recognition', emoji: '🏆', category: 'Professional Support & Learning' },
    { key: 'benProfDegreeAssist', label: 'Professional degree assistance', emoji: '🎓', category: 'Professional Support & Learning' },
];

export const BENEFIT_CATEGORIES = [
    'Office Perks',
    'Financial Benefits',
    'Health & Insurance',
    'Professional Support & Learning',
];
