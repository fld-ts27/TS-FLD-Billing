export type Language = 'en' | 'th';

export type PaymentStatus = 'paid' | 'unpaid' | 'pending_verification' | 'partially_paid';

export type PaymentMethod = 'cash' | 'bank_transfer';

export type VerificationStatus = 'pending_verification' | 'verified' | 'rejected';

export type MemberStatus = 'active' | 'inactive';

export type BillStatus = 'active' | 'inactive' | 'archived';

export interface MemberRecord {
  id: string;
  nickname: string;
  status: MemberStatus;
  dateAdded: string;
}

export interface BillRecord {
  id: string;
  nameEn: string;
  nameTh: string;
  category: string;
  billingPeriod: string;
  description: string;
  requiredAmount: number;
  dueDate: string;
  status: BillStatus;
}

export interface BillAssignmentRecord {
  id: string;
  billId: string;
  memberId: string;
  requiredAmount: number;
  verifiedAmountPaid: number;
  outstandingBalance: number;
  paymentStatus: PaymentStatus;
}

export interface TransactionRecord {
  id: string;
  date: string;
  time: string;
  memberId: string;
  memberNickname: string;
  billId: string;
  billType: string;
  billNameTh: string;
  billingPeriod: string;
  requiredAmount: number;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  proofFileId: string;
  proofFileName: string;
  proofUrl: string;
  verificationStatus: VerificationStatus;
  verifiedBy: string;
  verificationDate: string;
  rejectionReason: string;
  remarks: string;
  clientSubmissionId?: string;
}

export interface PublicSettings {
  departmentName: string;
  bankName: string;
  bankCode: string;
  accountHolder: string;
  bankAccountNumber: string;
  hasQrCode: boolean;
  qrCodeUpdatedAt: string;
  currency: string;
  defaultLanguage: Language;
  timezone: string;
  accessCodeEnabled: boolean;
}

export interface AdminSettings extends PublicSettings {
  googleSheetUrl: string;
  googleDriveFolderUrl: string;
  appsScriptWebAppUrl: string;
  adminEmail: string;
}

export interface ActivityLogRecord {
  id: string;
  timestamp: string;
  action: string;
  authorizedUser: string;
  referenceId: string;
  description: string;
}

export interface DashboardMemberRow {
  assignmentId: string;
  billId: string;
  billNameEn: string;
  billNameTh: string;
  billingPeriod: string;
  memberId: string;
  nickname: string;
  requiredAmount: number;
  verifiedAmountPaid: number;
  outstandingBalance: number;
  paymentStatus: PaymentStatus;
  pendingCount: number;
  hasVerifiedPayment: boolean;
}

export interface DashboardSummary {
  totalMembers: number;
  totalExpected: number;
  totalVerified: number;
  totalOutstanding: number;
  paidCount: number;
  unpaidCount: number;
  pendingCount: number;
  partialCount: number;
  collectionPercent: number;
}

export interface PublicDashboardPayload {
  summary: DashboardSummary;
  rows: DashboardMemberRow[];
  bills: BillRecord[];
  members: MemberRecord[];
  periods: string[];
  settings: PublicSettings;
}

export interface PublicTransactionLookup {
  id: string;
  date: string;
  time: string;
  memberNickname: string;
  billType: string;
  billNameTh: string;
  billingPeriod: string;
  requiredAmount: number;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  verificationStatus: VerificationStatus;
  verificationDate: string;
  rejectionReason: string;
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  envConfigured: boolean;
  authenticated: boolean;
  adminLabel: string;
}

export interface AppsScriptFileItem {
  filename: string;
  title: string;
  language: string;
  description: string;
  content: string;
}
