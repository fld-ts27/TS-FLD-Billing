import type { Language, PaymentMethod, PaymentStatus, VerificationStatus } from './types';

export interface Translations {
  appName: string;
  navHome: string;
  navPayBill: string;
  navHistory: string;
  navStatusShort: string;
  navSettings: string;
  navAdmin: string;
  quickPay: string;
  dashboardTitle: string;
  dashboardSubtitle: string;
  filterAllBills: string;
  filterAllPeriods: string;
  billType: string;
  billingPeriod: string;
  totalMembers: string;
  totalExpected: string;
  totalVerified: string;
  totalOutstanding: string;
  paidMembers: string;
  unpaidMembers: string;
  pendingVerification: string;
  partiallyPaid: string;
  collectionProgress: string;
  verifiedOnlyNote: string;
  clickToFilter: string;
  showingFilter: string;
  clearFilter: string;
  memberListTitle: string;
  searchNickname: string;
  colNickname: string;
  colBill: string;
  colRequired: string;
  colPaid: string;
  colRemaining: string;
  colStatus: string;
  colAction: string;
  payNow: string;
  noMatchingMembers: string;
  statusPaid: string;
  statusUnpaid: string;
  statusPending: string;
  statusPartial: string;
  statusVerified: string;
  statusRejected: string;
  methodCash: string;
  methodBank: string;
  // Payment wizard
  payWizardTitle: string;
  payWizardSubtitle: string;
  stepOf: string;
  step1Label: string;
  step2Label: string;
  step3Label: string;
  step4Label: string;
  step5Label: string;
  step6Label: string;
  step7Label: string;
  selectBillPrompt: string;
  dueDate: string;
  requiredAmount: string;
  noActiveBills: string;
  selectMemberPrompt: string;
  chooseNickname: string;
  duplicateWarningTitle: string;
  duplicateWarningBody: string;
  confirmDuplicateCheckbox: string;
  confirmAmountTitle: string;
  amountToPay: string;
  actualAmountPaid: string;
  remainingAfterThis: string;
  fullAmountBtn: string;
  remainingAmountBtn: string;
  remarksOptional: string;
  remarksPlaceholder: string;
  choosePaymentMethod: string;
  cashDesc: string;
  bankDesc: string;
  bankDetailsTitle: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  copyAccount: string;
  copiedAccount: string;
  saveQr: string;
  enlargeQr: string;
  noQrTitle: string;
  noQrDesc: string;
  uploadProofTitle: string;
  cashProofNote: string;
  bankProofNote: string;
  takePhotoBtn: string;
  uploadFileBtn: string;
  supportedFormats: string;
  compressingImage: string;
  replacePhoto: string;
  removePhoto: string;
  proofRequiredError: string;
  reviewTitle: string;
  reviewHint: string;
  savePaymentBtn: string;
  savingPayment: string;
  successTitle: string;
  successMessage: string;
  referenceNumber: string;
  makeAnotherPayment: string;
  backToDashboard: string;
  backBtn: string;
  nextBtn: string;
  cancelBtn: string;
  closeBtn: string;
  // History
  historyTitle: string;
  historySubtitle: string;
  lookupHint: string;
  referencePlaceholder: string;
  filterAllMethods: string;
  filterAllStatuses: string;
  searchBtn: string;
  noLookupResults: string;
  submittedAt: string;
  verifiedAt: string;
  rejectionReason: string;
  privacyNotice: string;
  // Settings
  settingsTitle: string;
  settingsSubtitle: string;
  languageLabel: string;
  languageDesc: string;
  currencyLabel: string;
  timezoneLabel: string;
  departmentLabel: string;
  homeScreenTitle: string;
  homeScreenDesc: string;
  adminAccessTitle: string;
  adminAccessDesc: string;
  openAdminBtn: string;
  bankPreviewTitle: string;
  // Access Gate
  accessGateTitle: string;
  accessGateDesc: string;
  accessCodeLabel: string;
  unlockBtn: string;
  // Admin
  adminTitle: string;
  adminSetupTitle: string;
  adminSetupDesc: string;
  adminLabelField: string;
  adminPasswordLabel: string;
  adminConfirmPasswordLabel: string;
  createAdminBtn: string;
  adminLoginTitle: string;
  adminLoginDesc: string;
  signInBtn: string;
  signOutBtn: string;
  tabOverview: string;
  tabVerify: string;
  tabBills: string;
  tabMembers: string;
  tabManual: string;
  tabBank: string;
  tabLogs: string;
  tabAppsScript: string;
  approveBtn: string;
  rejectBtn: string;
  viewReceiptBtn: string;
  rejectReasonLabel: string;
  rejectReasonPlaceholder: string;
  confirmRejectBtn: string;
  exportTransactionsCsv: string;
  exportSummaryCsv: string;
  openSheetBtn: string;
  openDriveBtn: string;
  archivePeriodBtn: string;
  addMemberBtn: string;
  createBillBtn: string;
  recordManualBtn: string;
  saveSettingsBtn: string;
  uploadQrBtn: string;
  removeQrBtn: string;
  correctBtn: string;
  auditNoteLabel: string;
  saveCorrectionBtn: string;
  allFilter: string;
  loadingText: string;
  retryBtn: string;
  errorGeneric: string;
  downloadFileBtn: string;
  downloadZipBtn: string;
  copyCodeBtn: string;
  copiedCode: string;
  activeLabel: string;
  inactiveLabel: string;
  archivedLabel: string;
  noDataYet: string;
  confirmArchiveMsg: string;
}

const en: Translations = {
  appName: 'TS-FLD Billing System',
  navHome: 'Dashboard',
  navPayBill: 'Pay Bill',
  navHistory: 'Payment History',
  navStatusShort: 'Status',
  navSettings: 'Settings',
  navAdmin: 'Admin Portal',
  quickPay: 'Pay Bill',
  dashboardTitle: 'Department Overview',
  dashboardSubtitle: 'Track shared bills, verified payments, and outstanding balances.',
  filterAllBills: 'All Bill Types',
  filterAllPeriods: 'All Periods',
  billType: 'Bill Type',
  billingPeriod: 'Billing Period',
  totalMembers: 'Total Members',
  totalExpected: 'Expected Collections',
  totalVerified: 'Verified Payments',
  totalOutstanding: 'Outstanding Balance',
  paidMembers: 'Paid',
  unpaidMembers: 'Unpaid',
  pendingVerification: 'Pending Verification',
  partiallyPaid: 'Partially Paid',
  collectionProgress: 'Collection Progress',
  verifiedOnlyNote: 'Only administrator-verified payments count toward collected totals.',
  clickToFilter: 'Click a status card to filter the member list below.',
  showingFilter: 'Showing filter:',
  clearFilter: 'Show All',
  memberListTitle: 'Member Payment Status',
  searchNickname: 'Search nickname...',
  colNickname: 'Nickname',
  colBill: 'Bill',
  colRequired: 'Required',
  colPaid: 'Verified Paid',
  colRemaining: 'Remaining',
  colStatus: 'Status',
  colAction: 'Action',
  payNow: 'Pay',
  noMatchingMembers: 'No member records match the selected filters.',
  statusPaid: 'Paid',
  statusUnpaid: 'Unpaid',
  statusPending: 'Pending Verification',
  statusPartial: 'Partially Paid',
  statusVerified: 'Verified',
  statusRejected: 'Rejected',
  methodCash: 'Cash',
  methodBank: 'Bank Transfer',
  payWizardTitle: 'Submit a Payment',
  payWizardSubtitle: 'No personal Google account sign-in is required.',
  stepOf: 'Step',
  step1Label: 'Bill',
  step2Label: 'Member',
  step3Label: 'Amount',
  step4Label: 'Method',
  step5Label: 'Proof',
  step6Label: 'Review',
  step7Label: 'Done',
  selectBillPrompt: 'Select the bill you want to pay',
  dueDate: 'Due date',
  requiredAmount: 'Required Amount',
  noActiveBills: 'No active bills are currently open for payment.',
  selectMemberPrompt: 'Select your member nickname',
  chooseNickname: 'Choose or search nickname...',
  duplicateWarningTitle: 'Previous payment detected',
  duplicateWarningBody: 'This member already has a paid or pending payment for this bill. Please confirm before submitting another payment.',
  confirmDuplicateCheckbox: 'I understand and want to submit an additional payment for this bill.',
  confirmAmountTitle: 'Confirm your payment amount',
  amountToPay: 'Amount to be paid',
  actualAmountPaid: 'Actual Amount Paid (฿)',
  remainingAfterThis: 'Remaining after this payment',
  fullAmountBtn: 'Full Bill',
  remainingAmountBtn: 'Remaining',
  remarksOptional: 'Remarks (optional)',
  remarksPlaceholder: 'e.g. Paid in person at desk, split transfer...',
  choosePaymentMethod: 'Choose how you paid',
  cashDesc: 'Handed cash to department treasurer. Photo of cash or signed slip required.',
  bankDesc: 'Transfer to the official department bank account or PromptPay QR.',
  bankDetailsTitle: 'Official Payment Account',
  bankName: 'Bank Name',
  accountHolder: 'Account Holder',
  accountNumber: 'Account Number',
  copyAccount: 'Copy Number',
  copiedAccount: 'Copied',
  saveQr: 'Save QR Code',
  enlargeQr: 'Enlarge QR',
  noQrTitle: 'Official QR code not uploaded yet',
  noQrDesc: 'An administrator can upload the verified PromptPay or bank QR code in Admin Settings.',
  uploadProofTitle: 'Upload Proof of Payment',
  cashProofNote: 'Take a clear photo of the cash or cash receipt. Status stays Pending Verification until confirmed.',
  bankProofNote: 'Upload your bank transfer slip or take a photo of the receipt.',
  takePhotoBtn: 'Take Photo',
  uploadFileBtn: 'Choose Image',
  supportedFormats: 'JPG, JPEG, PNG, or WebP · Automatically compressed for fast upload',
  compressingImage: 'Optimizing receipt image...',
  replacePhoto: 'Replace',
  removePhoto: 'Remove',
  proofRequiredError: 'Please upload a proof of payment image before continuing.',
  reviewTitle: 'Review & Confirm',
  reviewHint: 'Check all details carefully before saving your payment record.',
  savePaymentBtn: 'Save Payment',
  savingPayment: 'Saving Payment...',
  successTitle: 'Payment Submitted!',
  successMessage: 'Payment successfully submitted! Your payment is awaiting verification.',
  referenceNumber: 'Submission Reference Number',
  makeAnotherPayment: 'Submit Another Payment',
  backToDashboard: 'Back to Dashboard',
  backBtn: 'Back',
  nextBtn: 'Continue',
  cancelBtn: 'Cancel',
  closeBtn: 'Close',
  historyTitle: 'Payment History & Status Lookup',
  historySubtitle: 'Check your submission status using your reference number or nickname.',
  lookupHint: 'Enter your submission reference ID (e.g. TXN-...) or select your nickname to view status.',
  referencePlaceholder: 'Reference ID (e.g. TXN-20261223-004)',
  filterAllMethods: 'All Methods',
  filterAllStatuses: 'All Statuses',
  searchBtn: 'Check Status',
  noLookupResults: 'No matching payment records found.',
  submittedAt: 'Submitted',
  verifiedAt: 'Verified',
  rejectionReason: 'Rejection Reason',
  privacyNotice: 'For privacy, receipt photos and internal remarks are restricted to authorized administrators.',
  settingsTitle: 'Settings & Preferences',
  settingsSubtitle: 'Configure language preference and view department information.',
  languageLabel: 'Display Language',
  languageDesc: 'Your choice is remembered automatically on this device.',
  currencyLabel: 'Currency',
  timezoneLabel: 'Time Zone',
  departmentLabel: 'Department',
  homeScreenTitle: 'Add to Mobile Home Screen',
  homeScreenDesc: 'Open this page in Chrome or Safari and tap Share or Menu, then choose Add to Home Screen for quick one-tap billing access.',
  adminAccessTitle: 'Administrator Portal',
  adminAccessDesc: 'Verify receipts, manage members and bills, upload payment QR codes, export CSV reports, and download the Google Apps Script package.',
  openAdminBtn: 'Open Admin Portal',
  bankPreviewTitle: 'Department Receiving Account',
  accessGateTitle: 'Department Access Required',
  accessGateDesc: 'Enter the TS-FLD department access code to continue.',
  accessCodeLabel: 'Department Access Code',
  unlockBtn: 'Enter System',
  adminTitle: 'Administrator Console',
  adminSetupTitle: 'First-Run Admin Setup',
  adminSetupDesc: 'Create your administrator password to secure financial verification and settings.',
  adminLabelField: 'Administrator Name',
  adminPasswordLabel: 'Password (min 8 characters)',
  adminConfirmPasswordLabel: 'Confirm Password',
  createAdminBtn: 'Create Admin Account',
  adminLoginTitle: 'Administrator Sign In',
  adminLoginDesc: 'Enter your administrator password to verify payments and manage records.',
  signInBtn: 'Sign In',
  signOutBtn: 'Sign Out',
  tabOverview: 'Summary',
  tabVerify: 'Verify Payments',
  tabBills: 'Bills',
  tabMembers: 'Members',
  tabManual: 'Manual Entry',
  tabBank: 'Bank & Settings',
  tabLogs: 'Audit Logs',
  tabAppsScript: 'Apps Script Package',
  approveBtn: 'Approve & Verify',
  rejectBtn: 'Reject',
  viewReceiptBtn: 'View Receipt',
  rejectReasonLabel: 'Reason for Rejection (required)',
  rejectReasonPlaceholder: 'e.g. Blurry slip, wrong amount, duplicate upload...',
  confirmRejectBtn: 'Confirm Rejection',
  exportTransactionsCsv: 'Export Transactions CSV',
  exportSummaryCsv: 'Export Summary CSV',
  openSheetBtn: 'Open Google Sheet',
  openDriveBtn: 'Open Drive Folder',
  archivePeriodBtn: 'Archive Period',
  addMemberBtn: 'Add Member',
  createBillBtn: 'Create Bill',
  recordManualBtn: 'Record Payment',
  saveSettingsBtn: 'Save Settings',
  uploadQrBtn: 'Upload Official QR Code',
  removeQrBtn: 'Remove QR',
  correctBtn: 'Correct',
  auditNoteLabel: 'Correction Reason (audit trail)',
  saveCorrectionBtn: 'Save Correction',
  allFilter: 'All',
  loadingText: 'Loading...',
  retryBtn: 'Retry',
  errorGeneric: 'Something went wrong. Please try again.',
  downloadFileBtn: 'Download',
  downloadZipBtn: 'Download All (.zip)',
  copyCodeBtn: 'Copy Code',
  copiedCode: 'Copied',
  activeLabel: 'Active',
  inactiveLabel: 'Inactive',
  archivedLabel: 'Archived',
  noDataYet: 'No records yet.',
  confirmArchiveMsg: 'Archive all bills in this billing period? Archived bills are hidden from the member payment form.',
};

const th: Translations = {
  appName: 'ระบบเรียกเก็บเงิน TS-FLD',
  navHome: 'ภาพรวม',
  navPayBill: 'ชำระเงิน',
  navHistory: 'ประวัติการชำระเงิน',
  navStatusShort: 'สถานะ',
  navSettings: 'การตั้งค่า',
  navAdmin: 'ผู้ดูแลระบบ',
  quickPay: 'ชำระเงิน',
  dashboardTitle: 'ภาพรวมการเก็บเงินแผนก',
  dashboardSubtitle: 'ติดตามรายการบิล ยอดที่ตรวจสอบแล้ว และยอดค้างชำระของสมาชิก',
  filterAllBills: 'ทุกประเภทค่าใช้จ่าย',
  filterAllPeriods: 'ทุกรอบบิล',
  billType: 'ประเภทค่าใช้จ่าย',
  billingPeriod: 'รอบบิล',
  totalMembers: 'สมาชิกทั้งหมด',
  totalExpected: 'ยอดที่คาดว่าจะได้รับ',
  totalVerified: 'ยอดที่ตรวจสอบแล้ว',
  totalOutstanding: 'ยอดค้างชำระ',
  paidMembers: 'ชำระแล้ว',
  unpaidMembers: 'ยังไม่ชำระ',
  pendingVerification: 'รอตรวจสอบ',
  partiallyPaid: 'ชำระบางส่วน',
  collectionProgress: 'ความคืบหน้าการเก็บเงิน',
  verifiedOnlyNote: 'นับเฉพาะยอดชำระที่ผู้ดูแลระบบตรวจสอบแล้วเท่านั้น',
  clickToFilter: 'แตะการ์ดสถานะเพื่อกรองรายชื่อสมาชิกด้านล่าง',
  showingFilter: 'กำลังกรองสถานะ:',
  clearFilter: 'แสดงทั้งหมด',
  memberListTitle: 'สถานะการชำระเงินของสมาชิก',
  searchNickname: 'ค้นหาชื่อเล่น...',
  colNickname: 'ชื่อเล่น',
  colBill: 'รายการบิล',
  colRequired: 'ยอดที่ต้องชำระ',
  colPaid: 'ชำระแล้ว (ยืนยัน)',
  colRemaining: 'คงเหลือ',
  colStatus: 'สถานะ',
  colAction: 'ดำเนินการ',
  payNow: 'ชำระ',
  noMatchingMembers: 'ไม่พบข้อมูลสมาชิกที่ตรงกับตัวกรอง',
  statusPaid: 'ชำระแล้ว',
  statusUnpaid: 'ยังไม่ชำระ',
  statusPending: 'รอตรวจสอบ',
  statusPartial: 'ชำระบางส่วน',
  statusVerified: 'ตรวจสอบแล้ว',
  statusRejected: 'ไม่อนุมัติ',
  methodCash: 'เงินสด',
  methodBank: 'โอนเงิน',
  payWizardTitle: 'แจ้งชำระเงิน',
  payWizardSubtitle: 'สมาชิกไม่จำเป็นต้องลงชื่อเข้าใช้บัญชี Google ส่วนตัว',
  stepOf: 'ขั้นตอน',
  step1Label: 'เลือกบิล',
  step2Label: 'ชื่อเล่น',
  step3Label: 'จำนวนเงิน',
  step4Label: 'วิธีชำระ',
  step5Label: 'หลักฐาน',
  step6Label: 'ตรวจสอบ',
  step7Label: 'สำเร็จ',
  selectBillPrompt: 'เลือกประเภทค่าใช้จ่ายที่ต้องการชำระ',
  dueDate: 'กำหนดชำระ',
  requiredAmount: 'ยอดที่ต้องชำระ',
  noActiveBills: 'ยังไม่มีรายการบิลที่เปิดรับชำระในขณะนี้',
  selectMemberPrompt: 'เลือกชื่อเล่นสมาชิก',
  chooseNickname: 'เลือกหรือค้นหาชื่อเล่น...',
  duplicateWarningTitle: 'พบรายการชำระเงินก่อนหน้า',
  duplicateWarningBody: 'สมาชิกท่านนี้มีรายการชำระแล้วหรือรอตรวจสอบสำหรับบิลนี้อยู่แล้ว กรุณายืนยันก่อนส่งรายการเพิ่มเติม',
  confirmDuplicateCheckbox: 'ฉันเข้าใจและต้องการส่งรายการชำระเงินเพิ่มเติมสำหรับบิลนี้',
  confirmAmountTitle: 'ยืนยันจำนวนเงินที่ชำระ',
  amountToPay: 'ยอดที่ต้องชำระ',
  actualAmountPaid: 'จำนวนเงินที่ชำระจริง (฿)',
  remainingAfterThis: 'ยอดคงเหลือหลังการชำระนี้',
  fullAmountBtn: 'เต็มจำนวน',
  remainingAmountBtn: 'ยอดคงเหลือ',
  remarksOptional: 'หมายเหตุ (ไม่บังคับ)',
  remarksPlaceholder: 'เช่น ชำระเงินสดที่โต๊ะ, โอนแบ่งจ่าย...',
  choosePaymentMethod: 'เลือกวิธีการชำระเงิน',
  cashDesc: 'มอบเงินสดให้ผู้ดูแลแผนก ต้องแนบรูปเงินสดหรือใบรับเงิน',
  bankDesc: 'โอนเข้าบัญชีธนาคารหรือสแกน QR Code PromptPay ของแผนก',
  bankDetailsTitle: 'ข้อมูลบัญชีรับชำระเงิน',
  bankName: 'ธนาคาร',
  accountHolder: 'ชื่อบัญชี',
  accountNumber: 'เลขที่บัญชี',
  copyAccount: 'คัดลอกเลขบัญชี',
  copiedAccount: 'คัดลอกแล้ว',
  saveQr: 'บันทึก QR Code',
  enlargeQr: 'ขยาย QR',
  noQrTitle: 'ยังไม่ได้อัปโหลด QR Code อย่างเป็นทางการ',
  noQrDesc: 'ผู้ดูแลระบบสามารถอัปโหลด QR Code PromptPay หรือธนาคารจริงได้ในหน้าการตั้งค่าผู้ดูแลระบบ',
  uploadProofTitle: 'แนบหลักฐานการชำระเงิน',
  cashProofNote: 'ถ่ายรูปเงินสดหรือใบเสร็จเงินสดให้ชัดเจน สถานะจะเป็นรอตรวจสอบจนกว่าผู้ดูแลจะยืนยัน',
  bankProofNote: 'อัปโหลดสลิปการโอนเงินหรือถ่ายรูปใบเสร็จ',
  takePhotoBtn: 'ถ่ายรูปด้วยกล้อง',
  uploadFileBtn: 'เลือกรูปภาพ',
  supportedFormats: 'รองรับ JPG, JPEG, PNG, WebP · ย่อขนาดอัตโนมัติเพื่อความรวดเร็ว',
  compressingImage: 'กำลังปรับขนาดรูปภาพ...',
  replacePhoto: 'เปลี่ยนรูป',
  removePhoto: 'ลบรูป',
  proofRequiredError: 'กรุณาแนบหลักฐานการชำระเงินก่อนดำเนินการต่อ',
  reviewTitle: 'ตรวจสอบและยืนยันข้อมูล',
  reviewHint: 'กรุณาตรวจสอบรายละเอียดให้ถูกต้องก่อนบันทึกการชำระเงิน',
  savePaymentBtn: 'บันทึกการชำระเงิน',
  savingPayment: 'กำลังบันทึกข้อมูล...',
  successTitle: 'ส่งรายการชำระเงินเรียบร้อย!',
  successMessage: 'บันทึกการชำระเงินสำเร็จแล้ว รายการของคุณอยู่ระหว่างรอตรวจสอบ',
  referenceNumber: 'หมายเลขอ้างอิงการชำระเงิน',
  makeAnotherPayment: 'แจ้งชำระรายการอื่น',
  backToDashboard: 'กลับไปหน้าภาพรวม',
  backBtn: 'ย้อนกลับ',
  nextBtn: 'ถัดไป',
  cancelBtn: 'ยกเลิก',
  closeBtn: 'ปิด',
  historyTitle: 'ประวัติการชำระเงินและตรวจสอบสถานะ',
  historySubtitle: 'ตรวจสอบสถานะการส่งรายการด้วยหมายเลขอ้างอิงหรือชื่อเล่นของคุณ',
  lookupHint: 'กรอกหมายเลขอ้างอิง (เช่น TXN-...) หรือเลือกชื่อเล่นเพื่อตรวจสอบสถานะ',
  referencePlaceholder: 'หมายเลขอ้างอิง (เช่น TXN-20261223-004)',
  filterAllMethods: 'ทุกวิธีชำระ',
  filterAllStatuses: 'ทุกสถานะ',
  searchBtn: 'ตรวจสอบสถานะ',
  noLookupResults: 'ไม่พบประวัติการชำระเงินที่ตรงกัน',
  submittedAt: 'ส่งเมื่อ',
  verifiedAt: 'ตรวจสอบเมื่อ',
  rejectionReason: 'เหตุผลที่ไม่อนุมัติ',
  privacyNotice: 'เพื่อความเป็นส่วนตัว รูปหลักฐานและหมายเหตุภายในจะเข้าถึงได้เฉพาะผู้ดูแลระบบเท่านั้น',
  settingsTitle: 'การตั้งค่าและความชอบ',
  settingsSubtitle: 'ตั้งค่าภาษาและดูข้อมูลพื้นฐานของแผนก',
  languageLabel: 'ภาษาที่แสดง',
  languageDesc: 'ระบบจะจดจำภาษาที่เลือกไว้ในอุปกรณ์นี้โดยอัตโนมัติ',
  currencyLabel: 'สกุลเงิน',
  timezoneLabel: 'เขตเวลา',
  departmentLabel: 'ชื่อหน่วยงาน',
  homeScreenTitle: 'เพิ่มไว้ที่หน้าจอหลักมือถือ',
  homeScreenDesc: 'เปิดหน้านี้ใน Chrome หรือ Safari แล้วเลือก แชร์ หรือ เมนู จากนั้นแตะ เพิ่มไปยังหน้าจอโฮม เพื่อเปิดใช้งานได้ทันที',
  adminAccessTitle: 'ระบบสำหรับผู้ดูแล',
  adminAccessDesc: 'ตรวจสอบสลิป จัดการสมาชิกและรายการบิล อัปโหลด QR Code ส่งออก CSV และดาวน์โหลดไฟล์ Google Apps Script',
  openAdminBtn: 'เข้าสู่ระบบผู้ดูแล',
  bankPreviewTitle: 'บัญชีธนาคารรับเงินของแผนก',
  accessGateTitle: 'กรุณากรอกรหัสเข้าใช้งานแผนก',
  accessGateDesc: 'ใส่รหัสผ่านแผนก TS-FLD เพื่อเข้าใช้งานระบบ',
  accessCodeLabel: 'รหัสเข้าใช้งานแผนก',
  unlockBtn: 'เข้าสู่ระบบ',
  adminTitle: 'แผงควบคุมผู้ดูแลระบบ',
  adminSetupTitle: 'ตั้งค่ารหัสผ่านผู้ดูแลครั้งแรก',
  adminSetupDesc: 'กำหนดรหัสผ่านผู้ดูแลระบบเพื่อป้องกันการเข้าถึงข้อมูลการเงินและการตรวจสอบสลิป',
  adminLabelField: 'ชื่อผู้ดูแลระบบ',
  adminPasswordLabel: 'รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)',
  adminConfirmPasswordLabel: 'ยืนยันรหัสผ่าน',
  createAdminBtn: 'สร้างรหัสผ่านผู้ดูแล',
  adminLoginTitle: 'ลงชื่อเข้าใช้ผู้ดูแลระบบ',
  adminLoginDesc: 'กรอกรหัสผ่านผู้ดูแลระบบเพื่อตรวจสอบรายการชำระเงินและจัดการข้อมูล',
  signInBtn: 'เข้าสู่ระบบ',
  signOutBtn: 'ออกจากระบบ',
  tabOverview: 'สรุปยอด',
  tabVerify: 'ตรวจสอบสลิป',
  tabBills: 'จัดการบิล',
  tabMembers: 'สมาชิก',
  tabManual: 'บันทึกด้วยตนเอง',
  tabBank: 'บัญชีและตั้งค่า',
  tabLogs: 'บันทึกกิจกรรม',
  tabAppsScript: 'ไฟล์ Apps Script',
  approveBtn: 'อนุมัติและยืนยัน',
  rejectBtn: 'ไม่อนุมัติ',
  viewReceiptBtn: 'ดูหลักฐาน',
  rejectReasonLabel: 'เหตุผลที่ไม่อนุมัติ (จำเป็น)',
  rejectReasonPlaceholder: 'เช่น สลิปไม่ชัดเจน ยอดไม่ตรง รายการซ้ำ...',
  confirmRejectBtn: 'ยืนยันไม่อนุมัติ',
  exportTransactionsCsv: 'ส่งออกรายการชำระ (CSV)',
  exportSummaryCsv: 'ส่งออกสรุปยอด (CSV)',
  openSheetBtn: 'เปิด Google Sheet',
  openDriveBtn: 'เปิดโฟลเดอร์ Drive',
  archivePeriodBtn: 'จัดเก็บรอบบิล',
  addMemberBtn: 'เพิ่มสมาชิก',
  createBillBtn: 'สร้างรายการบิล',
  recordManualBtn: 'บันทึกรายการชำระ',
  saveSettingsBtn: 'บันทึกการตั้งค่า',
  uploadQrBtn: 'อัปโหลด QR Code จริง',
  removeQrBtn: 'ลบ QR',
  correctBtn: 'แก้ไข',
  auditNoteLabel: 'เหตุผลในการแก้ไข (บันทึกประวัติ)',
  saveCorrectionBtn: 'บันทึกการแก้ไข',
  allFilter: 'ทั้งหมด',
  loadingText: 'กำลังโหลด...',
  retryBtn: 'ลองใหม่',
  errorGeneric: 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง',
  downloadFileBtn: 'ดาวน์โหลด',
  downloadZipBtn: 'ดาวน์โหลดทั้งหมด (.zip)',
  copyCodeBtn: 'คัดลอกโค้ด',
  copiedCode: 'คัดลอกแล้ว',
  activeLabel: 'เปิดใช้งาน',
  inactiveLabel: 'ปิดใช้งาน',
  archivedLabel: 'จัดเก็บแล้ว',
  noDataYet: 'ยังไม่มีข้อมูล',
  confirmArchiveMsg: 'ต้องการจัดเก็บรายการบิลทั้งหมดในรอบบิลนี้หรือไม่? บิลที่จัดเก็บจะถูกซ่อนจากหน้าชำระเงินของสมาชิก',
};

export const dictionaries: Record<Language, Translations> = { en, th };

export function getStatusLabel(status: PaymentStatus | VerificationStatus, t: Translations): string {
  switch (status) {
    case 'paid':
      return t.statusPaid;
    case 'unpaid':
      return t.statusUnpaid;
    case 'pending_verification':
      return t.statusPending;
    case 'partially_paid':
      return t.statusPartial;
    case 'verified':
      return t.statusVerified;
    case 'rejected':
      return t.statusRejected;
    default:
      return status;
  }
}

export function getMethodLabel(method: PaymentMethod, t: Translations): string {
  return method === 'cash' ? t.methodCash : t.methodBank;
}
