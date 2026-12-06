import type { LanguageCode } from '../types/finance';

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
];

export interface TranslationBundle {
  navOverview: string;
  navBudgets: string;
  navSplits: string;
  navReports: string;
  navTransactions: string;
  workspace: string;
  addTransaction: string;
  inviteMember: string;
  inviteTitle: string;
  inviteDesc: string;
  householdView: string;
  personalView: string;
  heroHouseholdTitle: string;
  heroHouseholdSubtitle: string;
  heroPersonalTitle: string;
  heroPersonalSubtitle: string;
  householdIncome: string;
  personalIncome: string;
  totalSpending: string;
  availableToPlan: string;
  savingsProgress: string;
  budgetRemaining: string;
  cashFlowHousehold: string;
  cashFlowPersonal: string;
  weekly: string;
  monthly: string;
  yearly: string;
  income: string;
  expenses: string;
  expenseBreakdown: string;
  sharedSplitBreakdown: string;
  recentActivity: string;
  allActivity: string;
  backToOverview: string;
  privateBadge: string;
  sharedBadge: string;
  privacyNoteStrong: string;
  privacyNoteBody: string;
  savingsGoal: string;
  newGoal: string;
  sharedBalances: string;
  openSplits: string;
  fullReports: string;
  adjustBudgets: string;
  manageSplits: string;
  budgetApproaching: string;
  budgetExceeded: string;
  createHousehold: string;
  languageLabel: string;
}

const EN: TranslationBundle = {
  navOverview: 'Overview',
  navBudgets: 'Budgets & Goals',
  navSplits: 'Split Expenses',
  navReports: 'Reports',
  navTransactions: 'Transactions',
  workspace: 'Workspace',
  addTransaction: 'Add transaction',
  inviteMember: 'Invite a member',
  inviteTitle: 'Money works better together',
  inviteDesc: 'Bring your household into one clear view.',
  householdView: 'Household',
  personalView: 'Personal',
  heroHouseholdTitle: 'Your money, in one shared view.',
  heroHouseholdSubtitle:
    'Combined household income, shared expenses, and group balances — private items stay excluded.',
  heroPersonalTitle: 'Your personal finances, private by default.',
  heroPersonalSubtitle:
    'Your private entries and your shared contributions in one place. Only you see Private items.',
  householdIncome: 'Household income',
  personalIncome: 'Personal income',
  totalSpending: 'Total spending',
  availableToPlan: 'Available to plan',
  savingsProgress: 'Savings progress',
  budgetRemaining: 'budget left',
  cashFlowHousehold: 'Household cash flow',
  cashFlowPersonal: 'Personal cash flow',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  income: 'Income',
  expenses: 'Expenses',
  expenseBreakdown: 'Expense breakdown',
  sharedSplitBreakdown: 'Shared split breakdown',
  recentActivity: 'Recent activity',
  allActivity: 'All activity',
  backToOverview: 'Back to Overview',
  privateBadge: 'Private',
  sharedBadge: 'Shared',
  privacyNoteStrong: 'You control visibility.',
  privacyNoteBody:
    'Private entries never appear in household totals, charts, or another member’s view unless you explicitly share them.',
  savingsGoal: 'Savings goal',
  newGoal: '+ New goal',
  sharedBalances: 'Shared balances',
  openSplits: 'Open splits',
  fullReports: 'Full reports',
  adjustBudgets: 'Adjust budgets',
  manageSplits: 'Manage splits',
  budgetApproaching: 'Approaching budget',
  budgetExceeded: 'Over budget',
  createHousehold: 'Create household',
  languageLabel: 'App language',
};

const HI: TranslationBundle = {
  navOverview: 'सारांश',
  navBudgets: 'बजट और लक्ष्य',
  navSplits: 'खर्च विभाजन',
  navReports: 'रिपोर्ट',
  navTransactions: 'लेन-देन',
  workspace: 'कार्यक्षेत्र',
  addTransaction: 'लेन-देन जोड़ें',
  inviteMember: 'सदस्य आमंत्रित करें',
  inviteTitle: 'साथ मिलकर प्रबंधन आसान है',
  inviteDesc: 'अपने परिवार को एक स्पष्ट दृश्य में जोड़ें।',
  householdView: 'परिवार',
  personalView: 'व्यक्तिगत',
  heroHouseholdTitle: 'आपके परिवार का साझा वित्तीय सारांश।',
  heroHouseholdSubtitle:
    'साझा आय, साझा खर्च और समूह शेष — निजी प्रविष्टियाँ हमेशा छिपी रहती हैं।',
  heroPersonalTitle: 'आपका व्यक्तिगत वित्त, डिफ़ॉल्ट रूप से निजी।',
  heroPersonalSubtitle:
    'आपके निजी और साझा योगदान एक स्थान पर। निजी प्रविष्टियाँ केवल आप देख सकते हैं।',
  householdIncome: 'परिवार की आय',
  personalIncome: 'व्यक्तिगत आय',
  totalSpending: 'कुल खर्च',
  availableToPlan: 'योजना के लिए उपलब्ध',
  savingsProgress: 'बचत प्रगति',
  budgetRemaining: 'बजट शेष',
  cashFlowHousehold: 'परिवार नकदी प्रवाह',
  cashFlowPersonal: 'व्यक्तिगत नकदी प्रवाह',
  weekly: 'साप्ताहिक',
  monthly: 'मासिक',
  yearly: 'वार्षिक',
  income: 'आय',
  expenses: 'खर्च',
  expenseBreakdown: 'खर्च विवरण',
  sharedSplitBreakdown: 'साझा विभाजन',
  recentActivity: 'हाल की गतिविधि',
  allActivity: 'सभी लेन-देन',
  backToOverview: 'सारांश पर वापस',
  privateBadge: 'निजी',
  sharedBadge: 'साझा',
  privacyNoteStrong: 'दृश्यता आपके नियंत्रण में है।',
  privacyNoteBody:
    'जब तक आप स्वयं साझा नहीं करते, निजी प्रविष्टियाँ परिवार के कुल योग या चार्ट में नहीं दिखतीं।',
  savingsGoal: 'बचत लक्ष्य',
  newGoal: '+ नया लक्ष्य',
  sharedBalances: 'साझा शेष',
  openSplits: 'विभाजन खोलें',
  fullReports: 'पूरी रिपोर्ट',
  adjustBudgets: 'बजट बदलें',
  manageSplits: 'विभाजन देखें',
  budgetApproaching: 'बजट के करीब',
  budgetExceeded: 'बजट से अधिक',
  createHousehold: 'नया परिवार बनाएँ',
  languageLabel: 'ऐप भाषा',
};

const TE: TranslationBundle = {
  navOverview: 'సారాంశం',
  navBudgets: 'బడ్జెట్ & లక్ష్యాలు',
  navSplits: 'ఖర్చు విభజన',
  navReports: 'నివేదికలు',
  navTransactions: 'లావాదేవీలు',
  workspace: 'వర్క్‌స్పేస్',
  addTransaction: 'లావాదేవీ జోడించు',
  inviteMember: 'సభ్యుడిని ఆహ్వానించు',
  inviteTitle: 'కలిసి నిర్వహించడం సులభం',
  inviteDesc: 'మీ కుటుంబాన్ని ఒకే స్పష్టమైన వీక్షణలోకి తీసుకురండి.',
  householdView: 'కుటుంబం',
  personalView: 'వ్యక్తిగతం',
  heroHouseholdTitle: 'మీ కుటుంబ ఆర్థిక వివరాలు ఒకే చోట.',
  heroHouseholdSubtitle:
    'ఉమ్మడి ఆదాయం, ఉమ్మడి ఖర్చులు మరియు గ్రూప్ బ్యాలెన్స్‌లు — వ్యక్తిగత అంశాలు గోప్యంగా ఉంటాయి.',
  heroPersonalTitle: 'మీ వ్యక్తిగత ఆర్థిక వివరాలు, డిఫాల్ట్‌గా గోప్యంగా.',
  heroPersonalSubtitle:
    'మీ ప్రైవేట్ నమోదులు మరియు మీరు పంచుకున్న ఖర్చులు ఒకే చోట కనిపిస్తాయి.',
  householdIncome: 'కుటుంబ ఆదాయం',
  personalIncome: 'వ్యక్తిగత ఆదాయం',
  totalSpending: 'మొత్తం ఖర్చు',
  availableToPlan: 'ప్రణాళికకు అందుబాటులో',
  savingsProgress: 'పొదుపు పురోగతి',
  budgetRemaining: 'బడ్జెట్ మిగులు',
  cashFlowHousehold: 'కుటుంబ నగదు ప్రవాహం',
  cashFlowPersonal: 'వ్యక్తిగత నగదు ప్రవాహం',
  weekly: 'వారానికి',
  monthly: 'నెలవారీ',
  yearly: 'వార్షిక',
  income: 'ఆదాయం',
  expenses: 'ఖర్చులు',
  expenseBreakdown: 'ఖర్చుల వివరణ',
  sharedSplitBreakdown: 'ఉమ్మడి విభజన',
  recentActivity: 'ఇటీవలి కార్యకలాపాలు',
  allActivity: 'అన్ని లావాదేవీలు',
  backToOverview: 'సారాంశానికి వెళ్ళు',
  privateBadge: 'ప్రైవేట్',
  sharedBadge: 'ఉమ్మడి',
  privacyNoteStrong: 'గోప్యత మీ చేతుల్లో ఉంది.',
  privacyNoteBody:
    'మీరు పంచుకోవాలని ఎంచుకోకపోతే ప్రైవేట్ అంశాలు కుటుంబ మొత్తాలలో లేదా చార్ట్‌లలో కనిపించవు.',
  savingsGoal: 'పొదుపు లక్ష్యం',
  newGoal: '+ కొత్త లక్ష్యం',
  sharedBalances: 'ఉమ్మడి బ్యాలెన్స్‌లు',
  openSplits: 'విభజనలు చూడు',
  fullReports: 'పూర్తి నివేదికలు',
  adjustBudgets: 'బడ్జెట్ మార్చు',
  manageSplits: 'విభజన నిర్వహించు',
  budgetApproaching: 'బడ్జెట్‌కు దగ్గరగా',
  budgetExceeded: 'బడ్జెట్ మించింది',
  createHousehold: 'కుటుంబం సృష్టించు',
  languageLabel: 'యాప్ భాష',
};

const FR: TranslationBundle = {
  navOverview: 'Aperçu',
  navBudgets: 'Budgets et objectifs',
  navSplits: 'Dépenses partagées',
  navReports: 'Rapports',
  navTransactions: 'Transactions',
  workspace: 'Espace',
  addTransaction: 'Ajouter une opération',
  inviteMember: 'Inviter un membre',
  inviteTitle: 'Mieux gérer ensemble',
  inviteDesc: 'Réunissez votre foyer dans une vue claire.',
  householdView: 'Foyer',
  personalView: 'Personnel',
  heroHouseholdTitle: 'Vos finances de foyer, en toute clarté.',
  heroHouseholdSubtitle:
    'Revenus partagés, dépenses communes et soldes de groupe — vos éléments privés restent exclus.',
  heroPersonalTitle: 'Vos finances personnelles, privées par défaut.',
  heroPersonalSubtitle:
    'Vos entrées privées et vos contributions partagées au même endroit.',
  householdIncome: 'Revenus du foyer',
  personalIncome: 'Revenus personnels',
  totalSpending: 'Dépenses totales',
  availableToPlan: 'Disponible à planifier',
  savingsProgress: 'Progrès d’épargne',
  budgetRemaining: 'budget restant',
  cashFlowHousehold: 'Flux de trésorerie du foyer',
  cashFlowPersonal: 'Flux de trésorerie personnel',
  weekly: 'Hebdo',
  monthly: 'Mensuel',
  yearly: 'Annuel',
  income: 'Revenus',
  expenses: 'Dépenses',
  expenseBreakdown: 'Répartition des dépenses',
  sharedSplitBreakdown: 'Soldes partagés',
  recentActivity: 'Activité récente',
  allActivity: 'Tout voir',
  backToOverview: 'Retour à l’aperçu',
  privateBadge: 'Privé',
  sharedBadge: 'Partagé',
  privacyNoteStrong: 'Vous contrôlez la visibilité.',
  privacyNoteBody:
    'Les entrées privées n’apparaissent jamais dans les totaux ni les graphiques du foyer sans votre accord.',
  savingsGoal: 'Objectif d’épargne',
  newGoal: '+ Nouvel objectif',
  sharedBalances: 'Soldes partagés',
  openSplits: 'Voir les partages',
  fullReports: 'Rapports complets',
  adjustBudgets: 'Ajuster les budgets',
  manageSplits: 'Gérer les partages',
  budgetApproaching: 'Proche du budget',
  budgetExceeded: 'Budget dépassé',
  createHousehold: 'Créer un foyer',
  languageLabel: 'Langue de l’app',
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
