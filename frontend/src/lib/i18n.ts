import type { LanguageCode } from '../types/finance';

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
];

export interface TranslationBundle {
  navOverview: string;
  navTransactions: string;
  navBudgets: string;
  navGoals: string;
  navReports: string;
  navSplits: string;
  personalSpace: string;
  householdSpace: string;
  addTransaction: string;
  inviteMember: string;
  createOrJoinHousehold: string;
  personalIncome: string;
  householdIncome: string;
  spending: string;
  availableToPlan: string;
  savingsProgress: string;
  budgetRemaining: string;
  weekly: string;
  monthly: string;
  yearly: string;
  income: string;
  expenses: string;
  recentTransactions: string;
  allTransactions: string;
  personalBadge: string;
  sharedBadge: string;
  privacyNoteStrong: string;
  privacyNoteBody: string;
  budgetApproaching: string;
  budgetExceeded: string;
  languageLabel: string;
}

const EN: TranslationBundle = {
  navOverview: 'Overview',
  navTransactions: 'Transactions',
  navBudgets: 'Budgets',
  navGoals: 'Goals',
  navReports: 'Reports',
  navSplits: 'Split Expenses',
  personalSpace: 'Personal space',
  householdSpace: 'Shared household',
  addTransaction: 'Add transaction',
  inviteMember: 'Invite a member',
  createOrJoinHousehold: 'Set up a household (optional)',
  personalIncome: 'Personal income',
  householdIncome: 'Household income',
  spending: 'Spending',
  availableToPlan: 'Available to plan',
  savingsProgress: 'Savings progress',
  budgetRemaining: 'budget left',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  income: 'Income',
  expenses: 'Expenses',
  recentTransactions: 'Recent transactions',
  allTransactions: 'All transactions',
  personalBadge: 'Personal',
  sharedBadge: 'Shared',
  privacyNoteStrong: 'Private by default.',
  privacyNoteBody:
    'Sharing changes who can see a transaction — Personal items never appear in a household unless you share them.',
  budgetApproaching: 'Approaching budget',
  budgetExceeded: 'Over budget',
  languageLabel: 'Language',
};

const HI: TranslationBundle = {
  navOverview: 'सारांश',
  navTransactions: 'लेन-देन',
  navBudgets: 'बजट',
  navGoals: 'लक्ष्य',
  navReports: 'रिपोर्ट',
  navSplits: 'खर्च विभाजन',
  personalSpace: 'व्यक्तिगत स्थान',
  householdSpace: 'साझा परिवार',
  addTransaction: 'लेन-देन जोड़ें',
  inviteMember: 'सदस्य आमंत्रित करें',
  createOrJoinHousehold: 'परिवार बनाएँ या जुड़ें',
  personalIncome: 'व्यक्तिगत आय',
  householdIncome: 'परिवार की आय',
  spending: 'खर्च',
  availableToPlan: 'योजना के लिए उपलब्ध',
  savingsProgress: 'बचत प्रगति',
  budgetRemaining: 'बजट शेष',
  weekly: 'साप्ताहिक',
  monthly: 'मासिक',
  yearly: 'वार्षिक',
  income: 'आय',
  expenses: 'खर्च',
  recentTransactions: 'हाल के लेन-देन',
  allTransactions: 'सभी लेन-देन',
  personalBadge: 'निजी',
  sharedBadge: 'साझा',
  privacyNoteStrong: 'डिफ़ॉल्ट रूप से निजी।',
  privacyNoteBody:
    'नए लेन-देन व्यक्तिगत रहते हैं और जब तक आप साझा नहीं करते, परिवार में नहीं दिखते।',
  budgetApproaching: 'बजट के करीब',
  budgetExceeded: 'बजट से अधिक',
  languageLabel: 'भाषा',
};

const TE: TranslationBundle = {
  navOverview: 'సారాంశం',
  navTransactions: 'లావాదేవీలు',
  navBudgets: 'బడ్జెట్లు',
  navGoals: 'లక్ష్యాలు',
  navReports: 'నివేదికలు',
  navSplits: 'ఖర్చు విభజన',
  personalSpace: 'వ్యక్తిగత స్థలం',
  householdSpace: 'ఉమ్మడి కుటుంబం',
  addTransaction: 'లావాదేవీ జోడించు',
  inviteMember: 'సభ్యుడిని ఆహ్వానించు',
  createOrJoinHousehold: 'కుటుంబాన్ని సృష్టించండి లేదా చేరండి',
  personalIncome: 'వ్యక్తిగత ఆదాయం',
  householdIncome: 'కుటుంబ ఆదాయం',
  spending: 'ఖర్చు',
  availableToPlan: 'ప్రణాళికకు అందుబాటులో',
  savingsProgress: 'పొదుపు పురోగతి',
  budgetRemaining: 'బడ్జెట్ మిగులు',
  weekly: 'వారానికి',
  monthly: 'నెలవారీ',
  yearly: 'వార్షిక',
  income: 'ఆదాయం',
  expenses: 'ఖర్చులు',
  recentTransactions: 'ఇటీవలి లావాదేవీలు',
  allTransactions: 'అన్ని లావాదేవీలు',
  personalBadge: 'వ్యక్తిగతం',
  sharedBadge: 'ఉమ్మడి',
  privacyNoteStrong: 'డిఫాల్ట్‌గా గోప్యంగా ఉంటుంది.',
  privacyNoteBody:
    'కొత్త నమోదులు మీరు స్పష్టంగా పంచుకునే వరకు కుటుంబంలో కనిపించవు.',
  budgetApproaching: 'బడ్జెట్‌కు దగ్గరగా',
  budgetExceeded: 'బడ్జెట్ మించింది',
  languageLabel: 'భాష',
};

const FR: TranslationBundle = {
  navOverview: 'Aperçu',
  navTransactions: 'Transactions',
  navBudgets: 'Budgets',
  navGoals: 'Objectifs',
  navReports: 'Rapports',
  navSplits: 'Dépenses partagées',
  personalSpace: 'Espace personnel',
  householdSpace: 'Foyer partagé',
  addTransaction: 'Ajouter une transaction',
  inviteMember: 'Inviter un membre',
  createOrJoinHousehold: 'Créer ou rejoindre un foyer',
  personalIncome: 'Revenus personnels',
  householdIncome: 'Revenus du foyer',
  spending: 'Dépenses',
  availableToPlan: 'Disponible à planifier',
  savingsProgress: 'Épargne enregistrée',
  budgetRemaining: 'budget restant',
  weekly: 'Hebdo',
  monthly: 'Mensuel',
  yearly: 'Annuel',
  income: 'Revenus',
  expenses: 'Dépenses',
  recentTransactions: 'Transactions récentes',
  allTransactions: 'Toutes les transactions',
  personalBadge: 'Personnel',
  sharedBadge: 'Partagé',
  privacyNoteStrong: 'Privé par défaut.',
  privacyNoteBody:
    'Les nouvelles entrées restent personnelles et n’apparaissent dans un foyer que si vous les partagez.',
  budgetApproaching: 'Proche du budget',
  budgetExceeded: 'Budget dépassé',
  languageLabel: 'Langue',
};

const BUNDLES: Record<LanguageCode, TranslationBundle> = {
  en: EN,
  hi: HI,
  te: TE,
  fr: FR,
};

export function getTranslations(language: LanguageCode): TranslationBundle {
  return BUNDLES[language] ?? EN;
}
