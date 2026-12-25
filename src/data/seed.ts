import { addDaysISO, todayISO } from '../lib/format'
import type { ERPState, ServiceItem } from '../types/erp'

export function createSeedState(): ERPState {
  const today = todayISO()
  const d = (offset: number) => addDaysISO(today, offset)
  const ts = (offset: number, time: string) => `${addDaysISO(today, offset)}T${time}:00`

  const services: ServiceItem[] = [
    // Certificates (8)
    { id: 'svc-01', code: 'CERT-INC', name: 'Income Certificate', category: 'Certificates', govtFee: 34, serviceCharge: 120, turnaroundDays: 7, requiredDocs: ['Aadhaar Card', 'Ration Card', 'Income Proof', 'Passport Photo'], portalName: 'Aaple Sarkar', active: true, description: 'Annual family income certificate for scholarships and schemes.' },
    { id: 'svc-02', code: 'CERT-CAS', name: 'Caste Certificate', category: 'Certificates', govtFee: 34, serviceCharge: 220, turnaroundDays: 21, requiredDocs: ['Aadhaar Card', 'School LC / Bonafide', 'Caste / Old Certificate', 'Ration Card'], portalName: 'Aaple Sarkar', active: true, description: 'Fresh or renewed caste certificate from SDO office.' },
    { id: 'svc-03', code: 'CERT-DOM', name: 'Domicile & Nationality Certificate', category: 'Certificates', govtFee: 34, serviceCharge: 170, turnaroundDays: 15, requiredDocs: ['Aadhaar Card', 'School LC / Bonafide', 'Ration Card', 'Passport Photo'], portalName: 'Aaple Sarkar', active: true, description: 'State residence & Indian nationality proof.' },
    { id: 'svc-04', code: 'CERT-NCL', name: 'Non-Creamy Layer Certificate', category: 'Certificates', govtFee: 34, serviceCharge: 250, turnaroundDays: 21, requiredDocs: ['Aadhaar Card', 'Caste / Old Certificate', 'Income Proof', 'Passport Photo'], portalName: 'Aaple Sarkar', active: true, description: 'Required for OBC/VJNT/SBC reservations.' },
    { id: 'svc-05', code: 'CERT-EWS', name: 'EWS Certificate', category: 'Certificates', govtFee: 34, serviceCharge: 220, turnaroundDays: 15, requiredDocs: ['Aadhaar Card', 'Income Proof', 'Ration Card', 'Land Record (7/12)'], portalName: 'Aaple Sarkar', active: true, description: 'Economically Weaker Section eligibility certificate.' },
    { id: 'svc-06', code: 'CERT-AGE', name: 'Age & Nationality Certificate', category: 'Certificates', govtFee: 34, serviceCharge: 150, turnaroundDays: 10, requiredDocs: ['Aadhaar Card', 'School LC / Bonafide', 'Birth / Death Proof'], portalName: 'Aaple Sarkar', active: true },
    { id: 'svc-07', code: 'CERT-BIR', name: 'Birth Certificate (Online Copy)', category: 'Certificates', govtFee: 50, serviceCharge: 100, turnaroundDays: 5, requiredDocs: ['Aadhaar Card', 'Birth / Death Proof'], portalName: 'CRS / Municipal', active: true },
    { id: 'svc-08', code: 'CERT-DEA', name: 'Death Certificate (Online Copy)', category: 'Certificates', govtFee: 50, serviceCharge: 100, turnaroundDays: 5, requiredDocs: ['Aadhaar Card', 'Birth / Death Proof'], portalName: 'CRS / Municipal', active: true },

    // Identity & KYC (6)
    { id: 'svc-09', code: 'ID-PAN-NEW', name: 'New PAN Card (NSDL)', category: 'Identity & KYC', govtFee: 107, serviceCharge: 143, turnaroundDays: 12, requiredDocs: ['Aadhaar Card', 'Passport Photo', 'Signature'], portalName: 'NSDL / Protean', active: true },
    { id: 'svc-10', code: 'ID-PAN-COR', name: 'PAN Card Correction / Reprint', category: 'Identity & KYC', govtFee: 107, serviceCharge: 150, turnaroundDays: 14, requiredDocs: ['Aadhaar Card', 'PAN Card', 'Passport Photo', 'Signature'], portalName: 'NSDL / UTI', active: true },
    { id: 'svc-11', code: 'ID-VOT-NEW', name: 'Voter ID Registration (Form 6)', category: 'Identity & KYC', govtFee: 0, serviceCharge: 100, turnaroundDays: 25, requiredDocs: ['Aadhaar Card', 'Passport Photo', 'Electricity Bill'], portalName: 'NVSP / ECI', active: true },
    { id: 'svc-12', code: 'ID-VOT-COR', name: 'Voter ID Address / Name Update', category: 'Identity & KYC', govtFee: 0, serviceCharge: 100, turnaroundDays: 20, requiredDocs: ['Aadhaar Card', 'Electricity Bill'], portalName: 'NVSP / ECI', active: true },
    { id: 'svc-13', code: 'ID-PASS', name: 'Passport Fresh / Renewal Assist', category: 'Identity & KYC', govtFee: 1500, serviceCharge: 350, turnaroundDays: 30, requiredDocs: ['Aadhaar Card', 'PAN Card', 'School LC / Bonafide', 'Bank Passbook'], portalName: 'Passport Seva', active: true },
    { id: 'svc-14', code: 'ID-RATION', name: 'Ration Card Name Add / Delete', category: 'Identity & KYC', govtFee: 25, serviceCharge: 150, turnaroundDays: 18, requiredDocs: ['Aadhaar Card', 'Ration Card', 'Birth / Death Proof'], portalName: 'MahaFood', active: true },

    // Revenue & Land (5)
    { id: 'svc-15', code: 'REV-712', name: 'Digital Signed 7/12 Extract', category: 'Revenue & Land', govtFee: 15, serviceCharge: 35, turnaroundDays: 1, requiredDocs: ['Land Record (7/12)', 'Aadhaar Card'], portalName: 'Mahabhulekh', active: true },
    { id: 'svc-16', code: 'REV-8A', name: 'Digital 8A Khata Extract', category: 'Revenue & Land', govtFee: 15, serviceCharge: 35, turnaroundDays: 1, requiredDocs: ['Land Record (7/12)'], portalName: 'Mahabhulekh', active: true },
    { id: 'svc-17', code: 'REV-FARM', name: 'Shetkari (Farmer) Certificate', category: 'Revenue & Land', govtFee: 34, serviceCharge: 200, turnaroundDays: 14, requiredDocs: ['Aadhaar Card', 'Land Record (7/12)', 'Passport Photo'], portalName: 'Aaple Sarkar', active: true },
    { id: 'svc-18', code: 'REV-SOLV', name: 'Solvency Certificate', category: 'Revenue & Land', govtFee: 50, serviceCharge: 350, turnaroundDays: 21, requiredDocs: ['Aadhaar Card', 'Land Record (7/12)', 'Income Proof'], portalName: 'Aaple Sarkar', active: true },
    { id: 'svc-19', code: 'REV-GAZ', name: 'Gazette Name Change Filing', category: 'Revenue & Land', govtFee: 540, serviceCharge: 360, turnaroundDays: 30, requiredDocs: ['Aadhaar Card', 'PAN Card', 'Passport Photo', 'Signature'], portalName: 'MahaGazette', active: true },

    // Licenses & Permits (5)
    { id: 'svc-20', code: 'LIC-SHP', name: 'Shop Act License (Gumasta)', category: 'Licenses & Permits', govtFee: 100, serviceCharge: 350, turnaroundDays: 7, requiredDocs: ['Aadhaar Card', 'PAN Card', 'Electricity Bill', 'Passport Photo'], portalName: 'Aaple Sarkar Labour', active: true },
    { id: 'svc-21', code: 'LIC-UDY', name: 'Udyam MSME Registration', category: 'Licenses & Permits', govtFee: 0, serviceCharge: 250, turnaroundDays: 2, requiredDocs: ['Aadhaar Card', 'PAN Card', 'Bank Passbook'], portalName: 'Udyam Portal', active: true },
    { id: 'svc-22', code: 'LIC-FSS', name: 'FSSAI Basic Food Registration', category: 'Licenses & Permits', govtFee: 100, serviceCharge: 400, turnaroundDays: 10, requiredDocs: ['Aadhaar Card', 'PAN Card', 'Passport Photo', 'Business Registration'], portalName: 'FoSCoS FSSAI', active: true },
    { id: 'svc-23', code: 'LIC-DL-LR', name: 'Learning Driving License Assist', category: 'Licenses & Permits', govtFee: 200, serviceCharge: 200, turnaroundDays: 5, requiredDocs: ['Aadhaar Card', 'School LC / Bonafide', 'Passport Photo', 'Signature'], portalName: 'Parivahan Sarathi', active: true },
    { id: 'svc-24', code: 'LIC-POL', name: 'Police Clearance Certificate (PCC)', category: 'Licenses & Permits', govtFee: 100, serviceCharge: 250, turnaroundDays: 15, requiredDocs: ['Aadhaar Card', 'Passport Photo', 'Electricity Bill'], portalName: 'Aaple Sarkar Police', active: true },

    // Welfare Schemes (4)
    { id: 'svc-25', code: 'SCH-SEN', name: 'Senior Citizen Certificate', category: 'Welfare Schemes', govtFee: 34, serviceCharge: 120, turnaroundDays: 10, requiredDocs: ['Aadhaar Card', 'Passport Photo', 'Birth / Death Proof'], portalName: 'Aaple Sarkar', active: true },
    { id: 'svc-26', code: 'SCH-PMK', name: 'PM-KISAN KYC & Registration', category: 'Welfare Schemes', govtFee: 0, serviceCharge: 100, turnaroundDays: 7, requiredDocs: ['Aadhaar Card', 'Land Record (7/12)', 'Bank Passbook'], portalName: 'PM-KISAN Portal', active: true },
    { id: 'svc-27', code: 'SCH-AYU', name: 'Ayushman Bharat PMJAY Card', category: 'Welfare Schemes', govtFee: 0, serviceCharge: 80, turnaroundDays: 3, requiredDocs: ['Aadhaar Card', 'Ration Card'], portalName: 'NHA BIS Portal', active: true },
    { id: 'svc-28', code: 'SCH-MAHA', name: 'MahaDBT Scholarship Application', category: 'Welfare Schemes', govtFee: 0, serviceCharge: 150, turnaroundDays: 5, requiredDocs: ['Aadhaar Card', 'Income Proof', 'Caste / Old Certificate', 'Bank Passbook', 'School LC / Bonafide'], portalName: 'MahaDBT', active: true },

    // Tax & Filing (2)
    { id: 'svc-29', code: 'TAX-ITR', name: 'ITR Filing (Salaried / Basic)', category: 'Tax & Filing', govtFee: 0, serviceCharge: 600, turnaroundDays: 3, requiredDocs: ['PAN Card', 'Aadhaar Card', 'Bank Passbook'], portalName: 'Income Tax e-Filing', active: true },
    { id: 'svc-30', code: 'TAX-GST', name: 'GST Registration Assist', category: 'Tax & Filing', govtFee: 0, serviceCharge: 1200, turnaroundDays: 7, requiredDocs: ['PAN Card', 'Aadhaar Card', 'Electricity Bill', 'Business Registration', 'Bank Passbook'], portalName: 'GST Portal', active: false, description: 'Temporarily paused pending CA empanelment.' },
  ]

  const employees = [
    {
      id: 'emp-1',
      code: 'EMP-01',
      fullName: 'Sameer Bhaiya',
      email: 'sameer@sameercsc.example',
      phone: '8625820706',
      role: 'Admin' as const,
      active: true,
      joinedAt: '2022-04-01',
      dailyCashLimit: 50000,
      avatarColor: '#1d4ed8',
      permissions: {
        canReversePayments: true,
        canCloseDay: true,
        canEditServices: true,
        canViewReports: true,
        canManageEmployees: true,
      },
    },
    {
      id: 'emp-2',
      code: 'EMP-02',
      fullName: 'Arbaz',
      email: 'arbaz@sameercsc.example',
      phone: '9850123456',
      role: 'Senior Operator' as const,
      active: true,
      joinedAt: '2023-01-15',
      dailyCashLimit: 25000,
      avatarColor: '#0f766e',
      permissions: {
        canReversePayments: false,
        canCloseDay: true,
        canEditServices: true,
        canViewReports: true,
        canManageEmployees: false,
      },
    },
    {
      id: 'emp-3',
      code: 'EMP-03',
      fullName: 'Shubham',
      email: 'shubham@sameercsc.example',
      phone: '9765432198',
      role: 'Operator' as const,
      active: true,
      joinedAt: '2024-06-10',
      dailyCashLimit: 15000,
      avatarColor: '#7c3aed',
      permissions: {
        canReversePayments: false,
        canCloseDay: false,
        canEditServices: false,
        canViewReports: false,
        canManageEmployees: false,
      },
    },
  ]

  const customers = [
    { id: 'cust-01', customerCode: 'CUST-1001', fullName: 'Suresh Jadhav', mobile: '9823012345', category: 'Farmer' as const, address: 'At Post Wagholi, Near Maruti Temple', villageOrCity: 'Wagholi', taluka: 'Haveli', pincode: '412207', aadhaarLast4: '4821', panMasked: 'ABCPJ****K', kycStatus: 'Verified' as const, createdAt: ts(-45, '10:15'), updatedAt: ts(-1, '12:00') },
    { id: 'cust-02', customerCode: 'CUST-1002', fullName: 'Snehal Pawar', mobile: '9890456712', email: 'snehal.pawar@example.com', category: 'Student' as const, address: 'Flat 204, Sai Krupa Apt, Kothrud', villageOrCity: 'Pune', taluka: 'Haveli', pincode: '411038', aadhaarLast4: '7719', kycStatus: 'Verified' as const, createdAt: ts(-38, '11:30'), updatedAt: ts(0, '09:40') },
    { id: 'cust-03', customerCode: 'CUST-1003', fullName: 'Mahesh Shinde', mobile: '9764128901', category: 'Business' as const, address: 'Shop 12, Main Bazaar Road, Hadapsar', villageOrCity: 'Hadapsar', taluka: 'Haveli', pincode: '411028', aadhaarLast4: '1104', panMasked: 'BDMPS****R', kycStatus: 'Verified' as const, createdAt: ts(-34, '14:20'), updatedAt: ts(-2, '16:10') },
    { id: 'cust-04', customerCode: 'CUST-1004', fullName: 'Sunita Gaikwad', mobile: '9422098765', category: 'Senior Citizen' as const, address: '18, Laxmi Nagar, Parvati', villageOrCity: 'Pune', taluka: 'Pune City', pincode: '411009', aadhaarLast4: '3390', kycStatus: 'Verified' as const, createdAt: ts(-30, '10:05'), updatedAt: ts(-3, '11:00') },
    { id: 'cust-05', customerCode: 'CUST-1005', fullName: 'Rohan Bhosale', mobile: '9158234567', email: 'rohan.b@example.com', category: 'Student' as const, address: 'Plot 7, Shivaji Housing Society', villageOrCity: 'Loni Kalbhor', taluka: 'Haveli', pincode: '412201', aadhaarLast4: '6205', kycStatus: 'Partial' as const, createdAt: ts(-26, '15:40'), updatedAt: ts(-1, '13:20') },
    { id: 'cust-06', customerCode: 'CUST-1006', fullName: 'Anita More', mobile: '9822567890', category: 'Individual' as const, address: 'S.No. 42, Kharadi Bypass', villageOrCity: 'Kharadi', taluka: 'Haveli', pincode: '411014', aadhaarLast4: '9082', panMasked: 'CEBPM****L', kycStatus: 'Verified' as const, createdAt: ts(-24, '11:10'), updatedAt: ts(-4, '10:25') },
    { id: 'cust-07', customerCode: 'CUST-1007', fullName: 'Prakash Chavan', mobile: '9921345678', category: 'Farmer' as const, address: 'Grampanchayat Road, Manjari Bk', villageOrCity: 'Manjari', taluka: 'Haveli', pincode: '412307', aadhaarLast4: '5513', kycStatus: 'Partial' as const, createdAt: ts(-20, '09:50'), updatedAt: ts(-2, '14:15') },
    { id: 'cust-08', customerCode: 'CUST-1008', fullName: 'Kavita Sawant', mobile: '9604789123', email: 'kavita.sawant@example.com', category: 'Individual' as const, address: 'B-12, Green Park, Baner', villageOrCity: 'Baner', taluka: 'Haveli', pincode: '411045', aadhaarLast4: '2468', panMasked: 'AGQPS****D', kycStatus: 'Verified' as const, createdAt: ts(-18, '16:00'), updatedAt: ts(0, '10:10') },
    { id: 'cust-09', customerCode: 'CUST-1009', fullName: 'Vikram Kale', mobile: '9860234890', category: 'Business' as const, address: 'Gala 3, Market Yard Annex', villageOrCity: 'Pune', taluka: 'Pune City', pincode: '411037', aadhaarLast4: '8147', panMasked: 'AAFPK****M', kycStatus: 'Verified' as const, createdAt: ts(-16, '12:45'), updatedAt: ts(-1, '17:05') },
    { id: 'cust-10', customerCode: 'CUST-1010', fullName: 'Pooja Jagtap', mobile: '9552112233', category: 'Student' as const, address: 'Near Bus Stand, Saswad', villageOrCity: 'Saswad', taluka: 'Purandar', pincode: '412301', aadhaarLast4: '3912', kycStatus: 'Pending' as const, createdAt: ts(-12, '13:30'), updatedAt: ts(-3, '15:10') },
    { id: 'cust-11', customerCode: 'CUST-1011', fullName: 'Dattatray Nikam', mobile: '9423556677', category: 'Senior Citizen' as const, address: '45, Sadashiv Peth', villageOrCity: 'Pune', taluka: 'Pune City', pincode: '411030', aadhaarLast4: '6674', kycStatus: 'Verified' as const, createdAt: ts(-10, '10:20'), updatedAt: ts(-2, '12:45') },
    { id: 'cust-12', customerCode: 'CUST-1012', fullName: 'Nitin Mane', mobile: '9730889900', category: 'Business' as const, address: 'Opp. ST Depot, Shirur', villageOrCity: 'Shirur', taluka: 'Shirur', pincode: '412210', aadhaarLast4: '1590', panMasked: 'BHTPM****Q', kycStatus: 'Partial' as const, createdAt: ts(-8, '14:00'), updatedAt: ts(0, '11:20') },
    { id: 'cust-13', customerCode: 'CUST-1013', fullName: 'Meera Gokhale', mobile: '9823778811', email: 'meera.g@example.com', category: 'Individual' as const, address: '9, Prabhat Road Lane 5', villageOrCity: 'Pune', taluka: 'Pune City', pincode: '411004', aadhaarLast4: '4420', panMasked: 'ACDHG****B', kycStatus: 'Verified' as const, createdAt: ts(-6, '11:50'), updatedAt: ts(-1, '16:30') },
    { id: 'cust-14', customerCode: 'CUST-1014', fullName: 'Ganesh Thorat', mobile: '9011223344', category: 'Farmer' as const, address: 'At Post Uruli Kanchan', villageOrCity: 'Uruli Kanchan', taluka: 'Haveli', pincode: '412202', aadhaarLast4: '7231', kycStatus: 'Verified' as const, createdAt: ts(-4, '10:40'), updatedAt: ts(0, '10:50') },
    { id: 'cust-15', customerCode: 'CUST-1015', fullName: 'Aishwarya Joshi', mobile: '9881665544', category: 'Student' as const, address: 'C-8, Erandwane Colony', villageOrCity: 'Pune', taluka: 'Pune City', pincode: '411004', aadhaarLast4: '2956', kycStatus: 'Verified' as const, createdAt: ts(-2, '15:10'), updatedAt: ts(0, '12:05') },
    { id: 'cust-16', customerCode: 'CUST-1016', fullName: 'Salim Shaikh', mobile: '9763445566', category: 'Business' as const, address: 'Kondhwa Khurd, Main Road', villageOrCity: 'Kondhwa', taluka: 'Haveli', pincode: '411048', aadhaarLast4: '5088', panMasked: 'ADQPS****H', kycStatus: 'Verified' as const, createdAt: ts(-1, '09:30'), updatedAt: ts(0, '11:45') },
  ]

  const documents = [
    { id: 'doc-01', customerId: 'cust-01', docType: 'Aadhaar Card' as const, fileName: 'suresh_jadhav_aadhaar.pdf', fileSizeKB: 420, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-01/aadhaar-card_20261110.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-45, '10:22'), verifiedBy: 'emp-1' },
    { id: 'doc-02', customerId: 'cust-01', docType: 'Land Record (7/12)' as const, fileName: 'wagholi_gat_124_712.pdf', fileSizeKB: 680, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-01/land-record-712_20261110.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-45, '10:24'), verifiedBy: 'emp-1' },
    { id: 'doc-03', customerId: 'cust-01', docType: 'Bank Passbook' as const, fileName: 'sbi_passbook_front.jpg', fileSizeKB: 295, mimeType: 'image/jpeg', status: 'Verified' as const, storagePath: 'vault/cust-01/bank-passbook_20261125.jpg', uploadedBy: 'emp-3', uploadedAt: ts(-12, '14:15'), verifiedBy: 'emp-2' },
    { id: 'doc-04', customerId: 'cust-02', docType: 'Aadhaar Card' as const, fileName: 'snehal_aadhaar.pdf', fileSizeKB: 380, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-02/aadhaar-card_20261117.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-38, '11:35'), verifiedBy: 'emp-1' },
    { id: 'doc-05', customerId: 'cust-02', docType: 'Caste / Old Certificate' as const, fileName: 'old_caste_cert_father.pdf', fileSizeKB: 510, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-02/caste-old-certificate_20261117.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-38, '11:38'), verifiedBy: 'emp-1' },
    { id: 'doc-06', customerId: 'cust-02', docType: 'Income Proof' as const, fileName: 'talathi_income_2025.pdf', fileSizeKB: 340, mimeType: 'application/pdf', status: 'Expired' as const, expiryDate: d(-15), storagePath: 'vault/cust-02/income-proof_20250331.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-38, '11:40'), remarks: 'FY 2024-25 expired; request renewal.' },
    { id: 'doc-07', customerId: 'cust-03', docType: 'PAN Card' as const, fileName: 'mahesh_shinde_pan.jpg', fileSizeKB: 240, mimeType: 'image/jpeg', status: 'Verified' as const, storagePath: 'vault/cust-03/pan-card_20261121.jpg', uploadedBy: 'emp-1', uploadedAt: ts(-34, '14:25'), verifiedBy: 'emp-1' },
    { id: 'doc-08', customerId: 'cust-03', docType: 'Electricity Bill' as const, fileName: 'msedcl_shop_bill.pdf', fileSizeKB: 460, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-03/electricity-bill_20261121.pdf', uploadedBy: 'emp-1', uploadedAt: ts(-34, '14:28'), verifiedBy: 'emp-1' },
    { id: 'doc-09', customerId: 'cust-03', docType: 'Business Registration' as const, fileName: 'rent_agreement_shop12.pdf', fileSizeKB: 1240, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-03/business-registration_20261122.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-33, '12:00'), verifiedBy: 'emp-1' },
    { id: 'doc-10', customerId: 'cust-04', docType: 'Aadhaar Card' as const, fileName: 'sunita_aadhaar.pdf', fileSizeKB: 360, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-04/aadhaar-card_20261125.pdf', uploadedBy: 'emp-3', uploadedAt: ts(-30, '10:15'), verifiedBy: 'emp-2' },
    { id: 'doc-11', customerId: 'cust-04', docType: 'Passport Photo' as const, fileName: 'sunita_photo.jpg', fileSizeKB: 85, mimeType: 'image/jpeg', status: 'Verified' as const, storagePath: 'vault/cust-04/passport-photo_20261125.jpg', uploadedBy: 'emp-3', uploadedAt: ts(-30, '10:16'), verifiedBy: 'emp-2' },
    { id: 'doc-12', customerId: 'cust-05', docType: 'Aadhaar Card' as const, fileName: 'rohan_aadhaar_scan.jpg', fileSizeKB: 190, mimeType: 'image/jpeg', status: 'Rejected' as const, storagePath: 'vault/cust-05/aadhaar-card_20261129.jpg', uploadedBy: 'emp-3', uploadedAt: ts(-26, '15:50'), remarks: 'Blurry back side; request clear re-scan.' },
    { id: 'doc-13', customerId: 'cust-05', docType: 'School LC / Bonafide' as const, fileName: 'bonafide_mit_2026.pdf', fileSizeKB: 410, mimeType: 'application/pdf', status: 'Pending Verification' as const, storagePath: 'vault/cust-05/school-lc_20261224.pdf', uploadedBy: 'emp-3', uploadedAt: ts(-1, '13:18') },
    { id: 'doc-14', customerId: 'cust-06', docType: 'Aadhaar Card' as const, fileName: 'anita_more_aadhaar.pdf', fileSizeKB: 350, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-06/aadhaar-card_20261201.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-24, '11:15'), verifiedBy: 'emp-1' },
    { id: 'doc-15', customerId: 'cust-07', docType: 'Land Record (7/12)' as const, fileName: 'manjari_712.pdf', fileSizeKB: 590, mimeType: 'application/pdf', status: 'Pending Verification' as const, storagePath: 'vault/cust-07/land-record-712_20261223.pdf', uploadedBy: 'emp-3', uploadedAt: ts(-2, '14:10') },
    { id: 'doc-16', customerId: 'cust-08', docType: 'PAN Card' as const, fileName: 'kavita_pan.pdf', fileSizeKB: 270, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-08/pan-card_20261207.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-18, '16:10'), verifiedBy: 'emp-1' },
    { id: 'doc-17', customerId: 'cust-09', docType: 'Business Registration' as const, fileName: 'kale_traders_gumasta.pdf', fileSizeKB: 520, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-09/business-registration_20261209.pdf', uploadedBy: 'emp-1', uploadedAt: ts(-16, '12:55'), verifiedBy: 'emp-1' },
    { id: 'doc-18', customerId: 'cust-10', docType: 'Ration Card' as const, fileName: 'jagtap_ration.jpg', fileSizeKB: 315, mimeType: 'image/jpeg', status: 'Pending Verification' as const, storagePath: 'vault/cust-10/ration-card_20261222.jpg', uploadedBy: 'emp-3', uploadedAt: ts(-3, '15:08') },
    { id: 'doc-19', customerId: 'cust-11', docType: 'Birth / Death Proof' as const, fileName: 'nikam_age_proof.pdf', fileSizeKB: 440, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-11/birth-death-proof_20261215.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-10, '10:30'), verifiedBy: 'emp-1' },
    { id: 'doc-20', customerId: 'cust-12', docType: 'PAN Card' as const, fileName: 'nitin_mane_pan.pdf', fileSizeKB: 280, mimeType: 'application/pdf', status: 'Pending Verification' as const, storagePath: 'vault/cust-12/pan-card_20261225.pdf', uploadedBy: 'emp-2', uploadedAt: ts(0, '11:18') },
    { id: 'doc-21', customerId: 'cust-13', docType: 'Bank Passbook' as const, fileName: 'meera_hdfc_statement.pdf', fileSizeKB: 780, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-13/bank-passbook_20261224.pdf', uploadedBy: 'emp-1', uploadedAt: ts(-1, '16:28'), verifiedBy: 'emp-1' },
    { id: 'doc-22', customerId: 'cust-14', docType: 'Land Record (7/12)' as const, fileName: 'uruli_712_signed.pdf', fileSizeKB: 615, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-14/land-record-712_20261225.pdf', uploadedBy: 'emp-3', uploadedAt: ts(0, '10:48'), verifiedBy: 'emp-2' },
    { id: 'doc-23', customerId: 'cust-15', docType: 'School LC / Bonafide' as const, fileName: 'aishwarya_lc.pdf', fileSizeKB: 390, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-15/school-lc_20261223.pdf', uploadedBy: 'emp-2', uploadedAt: ts(-2, '15:20'), verifiedBy: 'emp-1' },
    { id: 'doc-24', customerId: 'cust-16', docType: 'Electricity Bill' as const, fileName: 'salim_shop_bill.pdf', fileSizeKB: 430, mimeType: 'application/pdf', status: 'Verified' as const, storagePath: 'vault/cust-16/electricity-bill_20261224.pdf', uploadedBy: 'emp-1', uploadedAt: ts(-1, '09:40'), verifiedBy: 'emp-1' },
  ]

  const applications = [
    { id: 'app-01', appNumber: 'SETU-2026-0101', customerId: 'cust-01', serviceId: 'svc-17', status: 'Delivered' as const, assignedTo: 'emp-2', govtFee: 34, serviceCharge: 200, discount: 0, totalFee: 234, govtAckNumber: 'MH-REV-88412', portalName: 'Aaple Sarkar', submittedDate: d(-18), followUpDate: d(-5), expectedDeliveryDate: d(-4), deliveredDate: d(-4), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Land Record (7/12)' as const, received: true }, { docType: 'Passport Photo' as const, received: true }], notes: [{ id: 'n-01', text: 'Certificate printed and handed over to customer.', authorId: 'emp-2', authorName: 'Arbaz', createdAt: ts(-4, '16:20') }], createdBy: 'emp-2', createdAt: ts(-18, '10:30'), updatedAt: ts(-4, '16:20') },
    { id: 'app-02', appNumber: 'SETU-2026-0102', customerId: 'cust-02', serviceId: 'svc-02', status: 'In Process' as const, assignedTo: 'emp-2', govtFee: 34, serviceCharge: 220, discount: 0, totalFee: 254, govtAckNumber: 'AS-CST-77319', portalName: 'Aaple Sarkar', submittedDate: d(-14), followUpDate: d(0), expectedDeliveryDate: d(7), priority: 'Urgent' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'School LC / Bonafide' as const, received: true }, { docType: 'Caste / Old Certificate' as const, received: true }, { docType: 'Ration Card' as const, received: true }], notes: [{ id: 'n-02', text: 'Forwarded to SDO clerk for verification.', authorId: 'emp-2', authorName: 'Arbaz', createdAt: ts(-6, '11:00') }], createdBy: 'emp-2', createdAt: ts(-14, '11:45'), updatedAt: ts(-1, '10:00') },
    { id: 'app-03', appNumber: 'SETU-2026-0103', customerId: 'cust-03', serviceId: 'svc-20', status: 'Ready' as const, assignedTo: 'emp-1', govtFee: 100, serviceCharge: 350, discount: 0, totalFee: 450, govtAckNumber: 'LAB-GUM-44102', portalName: 'Aaple Sarkar Labour', submittedDate: d(-9), followUpDate: d(0), expectedDeliveryDate: d(-2), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'PAN Card' as const, received: true }, { docType: 'Electricity Bill' as const, received: true }, { docType: 'Passport Photo' as const, received: true }], notes: [{ id: 'n-03', text: 'License PDF downloaded. Waiting for customer pickup & balance ₹250.', authorId: 'emp-1', authorName: 'Sameer Bhaiya', createdAt: ts(-2, '16:10') }], createdBy: 'emp-1', createdAt: ts(-9, '14:35'), updatedAt: ts(-2, '16:10') },
    { id: 'app-04', appNumber: 'SETU-2026-0104', customerId: 'cust-04', serviceId: 'svc-25', status: 'Delivered' as const, assignedTo: 'emp-3', govtFee: 34, serviceCharge: 120, discount: 20, totalFee: 134, govtAckNumber: 'AS-SEN-22984', portalName: 'Aaple Sarkar', submittedDate: d(-12), followUpDate: d(-3), expectedDeliveryDate: d(-2), deliveredDate: d(-2), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Birth / Death Proof' as const, received: true }], notes: [], createdBy: 'emp-3', createdAt: ts(-12, '10:25'), updatedAt: ts(-2, '15:00') },
    { id: 'app-05', appNumber: 'SETU-2026-0105', customerId: 'cust-05', serviceId: 'svc-04', status: 'Docs Pending' as const, assignedTo: 'emp-3', govtFee: 34, serviceCharge: 250, discount: 0, totalFee: 284, portalName: 'Aaple Sarkar', submittedDate: d(-7), followUpDate: d(-1), expectedDeliveryDate: d(14), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: false }, { docType: 'Caste / Old Certificate' as const, received: true }, { docType: 'Income Proof' as const, received: true }, { docType: 'Passport Photo' as const, received: true }], notes: [{ id: 'n-04', text: 'Aadhaar back scan blurry. Called customer to bring original.', authorId: 'emp-3', authorName: 'Shubham', createdAt: ts(-1, '13:20') }], createdBy: 'emp-3', createdAt: ts(-7, '15:55'), updatedAt: ts(-1, '13:20') },
    { id: 'app-06', appNumber: 'SETU-2026-0106', customerId: 'cust-06', serviceId: 'svc-13', status: 'Submitted' as const, assignedTo: 'emp-1', govtFee: 1500, serviceCharge: 350, discount: 0, totalFee: 1850, govtAckNumber: 'PSK-PN-901283', portalName: 'Passport Seva', submittedDate: d(-6), followUpDate: d(2), expectedDeliveryDate: d(24), priority: 'Urgent' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'PAN Card' as const, received: true }, { docType: 'School LC / Bonafide' as const, received: true }, { docType: 'Bank Passbook' as const, received: true }], notes: [{ id: 'n-05', text: 'Appointment booked at PSK Mundhwa for next week.', authorId: 'emp-1', authorName: 'Sameer Bhaiya', createdAt: ts(-4, '10:30') }], createdBy: 'emp-1', createdAt: ts(-6, '11:20'), updatedAt: ts(-4, '10:30') },
    { id: 'app-07', appNumber: 'SETU-2026-0107', customerId: 'cust-07', serviceId: 'svc-26', status: 'On Hold' as const, assignedTo: 'emp-3', govtFee: 0, serviceCharge: 100, discount: 0, totalFee: 100, portalName: 'PM-KISAN Portal', submittedDate: d(-10), followUpDate: d(-2), expectedDeliveryDate: d(-3), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Land Record (7/12)' as const, received: true }, { docType: 'Bank Passbook' as const, received: false }], notes: [{ id: 'n-06', text: 'Bank Aadhaar seeding pending at Gramin Bank branch.', authorId: 'emp-3', authorName: 'Shubham', createdAt: ts(-3, '12:10') }], createdBy: 'emp-3', createdAt: ts(-10, '10:00'), updatedAt: ts(-3, '12:10') },
    { id: 'app-08', appNumber: 'SETU-2026-0108', customerId: 'cust-08', serviceId: 'svc-29', status: 'In Process' as const, assignedTo: 'emp-1', govtFee: 0, serviceCharge: 600, discount: 0, totalFee: 600, govtAckNumber: 'ITR-2627-5120', portalName: 'Income Tax e-Filing', submittedDate: d(-5), followUpDate: d(1), expectedDeliveryDate: d(0), priority: 'Normal' as const, docsChecklist: [{ docType: 'PAN Card' as const, received: true }, { docType: 'Aadhaar Card' as const, received: true }, { docType: 'Bank Passbook' as const, received: true }], notes: [], createdBy: 'emp-1', createdAt: ts(-5, '16:15'), updatedAt: ts(-1, '11:30') },
    { id: 'app-09', appNumber: 'SETU-2026-0109', customerId: 'cust-09', serviceId: 'svc-22', status: 'Submitted' as const, assignedTo: 'emp-2', govtFee: 100, serviceCharge: 400, discount: 0, totalFee: 500, govtAckNumber: 'FSSAI-2026-3189', portalName: 'FoSCoS FSSAI', submittedDate: d(-4), followUpDate: d(0), expectedDeliveryDate: d(6), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'PAN Card' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Business Registration' as const, received: true }], notes: [], createdBy: 'emp-2', createdAt: ts(-4, '13:00'), updatedAt: ts(-1, '17:05') },
    { id: 'app-10', appNumber: 'SETU-2026-0110', customerId: 'cust-10', serviceId: 'svc-01', status: 'Docs Pending' as const, assignedTo: 'emp-3', govtFee: 34, serviceCharge: 120, discount: 0, totalFee: 154, portalName: 'Aaple Sarkar', submittedDate: d(-3), followUpDate: d(1), expectedDeliveryDate: d(4), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Ration Card' as const, received: true }, { docType: 'Income Proof' as const, received: false }, { docType: 'Passport Photo' as const, received: true }], notes: [], createdBy: 'emp-3', createdAt: ts(-3, '15:15'), updatedAt: ts(-3, '15:15') },
    { id: 'app-11', appNumber: 'SETU-2026-0111', customerId: 'cust-11', serviceId: 'svc-19', status: 'In Process' as const, assignedTo: 'emp-1', govtFee: 540, serviceCharge: 360, discount: 0, totalFee: 900, govtAckNumber: 'GAZ-MH-19204', portalName: 'MahaGazette', submittedDate: d(-11), followUpDate: d(-1), expectedDeliveryDate: d(19), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'PAN Card' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Signature' as const, received: true }], notes: [], createdBy: 'emp-1', createdAt: ts(-11, '11:00'), updatedAt: ts(-2, '12:45') },
    { id: 'app-12', appNumber: 'SETU-2026-0112', customerId: 'cust-12', serviceId: 'svc-21', status: 'Ready' as const, assignedTo: 'emp-2', govtFee: 0, serviceCharge: 250, discount: 0, totalFee: 250, govtAckNumber: 'UDYAM-MH-26-0098', portalName: 'Udyam Portal', submittedDate: d(-2), followUpDate: d(0), expectedDeliveryDate: d(0), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'PAN Card' as const, received: true }, { docType: 'Bank Passbook' as const, received: true }], notes: [{ id: 'n-07', text: 'Certificate issued; inform customer.', authorId: 'emp-2', authorName: 'Arbaz', createdAt: ts(0, '11:20') }], createdBy: 'emp-2', createdAt: ts(-2, '14:10'), updatedAt: ts(0, '11:20') },
    { id: 'app-13', appNumber: 'SETU-2026-0113', customerId: 'cust-13', serviceId: 'svc-09', status: 'Delivered' as const, assignedTo: 'emp-2', govtFee: 107, serviceCharge: 143, discount: 0, totalFee: 250, govtAckNumber: 'NSDL-88120934', portalName: 'NSDL / Protean', submittedDate: d(-15), followUpDate: d(-3), expectedDeliveryDate: d(-3), deliveredDate: d(-1), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Signature' as const, received: true }], notes: [], createdBy: 'emp-2', createdAt: ts(-15, '12:00'), updatedAt: ts(-1, '16:30') },
    { id: 'app-14', appNumber: 'SETU-2026-0114', customerId: 'cust-14', serviceId: 'svc-15', status: 'Delivered' as const, assignedTo: 'emp-3', govtFee: 15, serviceCharge: 35, discount: 0, totalFee: 50, govtAckNumber: 'MBL-712-9012', portalName: 'Mahabhulekh', submittedDate: d(0), followUpDate: d(0), expectedDeliveryDate: d(0), deliveredDate: d(0), priority: 'Normal' as const, docsChecklist: [{ docType: 'Land Record (7/12)' as const, received: true }, { docType: 'Aadhaar Card' as const, received: true }], notes: [], createdBy: 'emp-3', createdAt: ts(0, '10:50'), updatedAt: ts(0, '11:05') },
    { id: 'app-15', appNumber: 'SETU-2026-0115', customerId: 'cust-15', serviceId: 'svc-03', status: 'New' as const, assignedTo: 'emp-2', govtFee: 34, serviceCharge: 170, discount: 0, totalFee: 204, portalName: 'Aaple Sarkar', submittedDate: d(0), followUpDate: d(3), expectedDeliveryDate: d(15), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'School LC / Bonafide' as const, received: true }, { docType: 'Ration Card' as const, received: false }, { docType: 'Passport Photo' as const, received: true }], notes: [], createdBy: 'emp-2', createdAt: ts(0, '12:10'), updatedAt: ts(0, '12:10') },
    { id: 'app-16', appNumber: 'SETU-2026-0116', customerId: 'cust-16', serviceId: 'svc-24', status: 'Submitted' as const, assignedTo: 'emp-1', govtFee: 100, serviceCharge: 250, discount: 0, totalFee: 350, govtAckNumber: 'POL-PCC-4482', portalName: 'Aaple Sarkar Police', submittedDate: d(-1), followUpDate: d(4), expectedDeliveryDate: d(14), priority: 'Urgent' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Electricity Bill' as const, received: true }], notes: [], createdBy: 'emp-1', createdAt: ts(-1, '09:50'), updatedAt: ts(0, '11:45') },
    { id: 'app-17', appNumber: 'SETU-2026-0117', customerId: 'cust-01', serviceId: 'svc-18', status: 'In Process' as const, assignedTo: 'emp-1', govtFee: 50, serviceCharge: 350, discount: 0, totalFee: 400, govtAckNumber: 'AS-SLV-51234', portalName: 'Aaple Sarkar', submittedDate: d(-22), followUpDate: d(-4), expectedDeliveryDate: d(-1), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Land Record (7/12)' as const, received: true }, { docType: 'Income Proof' as const, received: true }], notes: [], createdBy: 'emp-1', createdAt: ts(-22, '12:00'), updatedAt: ts(-4, '14:00') },
    { id: 'app-18', appNumber: 'SETU-2026-0118', customerId: 'cust-03', serviceId: 'svc-10', status: 'Rejected' as const, assignedTo: 'emp-2', govtFee: 107, serviceCharge: 150, discount: 0, totalFee: 257, govtAckNumber: 'NSDL-COR-2201', portalName: 'NSDL / UTI', submittedDate: d(-16), followUpDate: d(-8), expectedDeliveryDate: d(-2), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'PAN Card' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Signature' as const, received: true }], notes: [{ id: 'n-08', text: 'DOB mismatch with Aadhaar. Customer requested refund / reversal.', authorId: 'emp-2', authorName: 'Arbaz', createdAt: ts(-8, '11:30') }], createdBy: 'emp-2', createdAt: ts(-16, '14:00'), updatedAt: ts(-8, '11:30') },
    { id: 'app-19', appNumber: 'SETU-2026-0119', customerId: 'cust-09', serviceId: 'svc-23', status: 'New' as const, assignedTo: 'emp-3', govtFee: 200, serviceCharge: 200, discount: 0, totalFee: 400, portalName: 'Parivahan Sarathi', submittedDate: d(0), followUpDate: d(2), expectedDeliveryDate: d(5), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'School LC / Bonafide' as const, received: true }, { docType: 'Passport Photo' as const, received: true }, { docType: 'Signature' as const, received: true }], notes: [], createdBy: 'emp-3', createdAt: ts(0, '13:15'), updatedAt: ts(0, '13:15') },
    { id: 'app-20', appNumber: 'SETU-2026-0120', customerId: 'cust-14', serviceId: 'svc-27', status: 'Ready' as const, assignedTo: 'emp-2', govtFee: 0, serviceCharge: 80, discount: 0, totalFee: 80, govtAckNumber: 'PMJAY-8941', portalName: 'NHA BIS Portal', submittedDate: d(-1), followUpDate: d(0), expectedDeliveryDate: d(2), priority: 'Normal' as const, docsChecklist: [{ docType: 'Aadhaar Card' as const, received: true }, { docType: 'Ration Card' as const, received: true }], notes: [], createdBy: 'emp-2', createdAt: ts(-1, '11:00'), updatedAt: ts(0, '09:20') },
  ]

  const payments = [
    // Historical + recent payments including partial, multiple, reversal & adjustment
    { id: 'pay-01', receiptNumber: 'RCP-2026-0201', applicationId: 'app-01', customerId: 'cust-01', entryType: 'Payment' as const, amount: 234, govtFeePortion: 34, serviceChargePortion: 200, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-2', paidAt: ts(-18, '10:35') },
    { id: 'pay-02', receiptNumber: 'RCP-2026-0202', applicationId: 'app-02', customerId: 'cust-02', entryType: 'Payment' as const, amount: 150, govtFeePortion: 34, serviceChargePortion: 116, mode: 'Google Pay' as const, utrReference: '634901238812', upiSenderName: 'Snehal Pawar', reconciliationStatus: 'Matched' as const, reconciledAt: ts(-13, '18:00'), reconciledBy: 'emp-1', collectedBy: 'emp-2', paidAt: ts(-14, '11:50') },
    { id: 'pay-03', receiptNumber: 'RCP-2026-0203', applicationId: 'app-03', customerId: 'cust-03', entryType: 'Payment' as const, amount: 200, govtFeePortion: 100, serviceChargePortion: 100, mode: 'PhonePe' as const, utrReference: '635412980045', upiSenderName: 'Mahesh Shinde', reconciliationStatus: 'Matched' as const, reconciledAt: ts(-8, '18:10'), reconciledBy: 'emp-1', collectedBy: 'emp-1', paidAt: ts(-9, '14:40') },
    { id: 'pay-04', receiptNumber: 'RCP-2026-0204', applicationId: 'app-04', customerId: 'cust-04', entryType: 'Payment' as const, amount: 134, govtFeePortion: 34, serviceChargePortion: 100, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-3', paidAt: ts(-12, '10:30') },
    { id: 'pay-05', receiptNumber: 'RCP-2026-0205', applicationId: 'app-06', customerId: 'cust-06', entryType: 'Payment' as const, amount: 1500, govtFeePortion: 1500, serviceChargePortion: 0, mode: 'Google Pay' as const, utrReference: '635788112233', upiSenderName: 'Anita More', reconciliationStatus: 'Matched' as const, reconciledAt: ts(-5, '18:05'), reconciledBy: 'emp-1', collectedBy: 'emp-1', paidAt: ts(-6, '11:25'), remarks: 'Advance for Passport Govt Fee.' },
    { id: 'pay-06', receiptNumber: 'RCP-2026-0206', applicationId: 'app-08', customerId: 'cust-08', entryType: 'Payment' as const, amount: 300, govtFeePortion: 0, serviceChargePortion: 300, mode: 'PhonePe' as const, utrReference: '635812349900', upiSenderName: 'Kavita S', reconciliationStatus: 'Matched' as const, reconciledAt: ts(-4, '18:00'), reconciledBy: 'emp-1', collectedBy: 'emp-1', paidAt: ts(-5, '16:20'), remarks: '50% advance.' },
    { id: 'pay-07', receiptNumber: 'RCP-2026-0207', applicationId: 'app-09', customerId: 'cust-09', entryType: 'Payment' as const, amount: 250, govtFeePortion: 100, serviceChargePortion: 150, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-2', paidAt: ts(-4, '13:05') },
    { id: 'pay-08', receiptNumber: 'RCP-2026-0208', applicationId: 'app-11', customerId: 'cust-11', entryType: 'Payment' as const, amount: 540, govtFeePortion: 540, serviceChargePortion: 0, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-1', paidAt: ts(-11, '11:10') },
    { id: 'pay-09', receiptNumber: 'RCP-2026-0209', applicationId: 'app-13', customerId: 'cust-13', entryType: 'Payment' as const, amount: 250, govtFeePortion: 107, serviceChargePortion: 143, mode: 'Google Pay' as const, utrReference: '634800991122', upiSenderName: 'Meera Gokhale', reconciliationStatus: 'Matched' as const, reconciledAt: ts(-14, '18:00'), reconciledBy: 'emp-1', collectedBy: 'emp-2', paidAt: ts(-15, '12:05') },
    { id: 'pay-10', receiptNumber: 'RCP-2026-0210', applicationId: 'app-17', customerId: 'cust-01', entryType: 'Payment' as const, amount: 150, govtFeePortion: 50, serviceChargePortion: 100, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-1', paidAt: ts(-22, '12:10') },
    // Original payment that was later reversed (NON-DESTRUCTIVE!)
    { id: 'pay-11', receiptNumber: 'RCP-2026-0211', applicationId: 'app-18', customerId: 'cust-03', entryType: 'Payment' as const, amount: 257, govtFeePortion: 107, serviceChargePortion: 150, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, isReversed: true, reversalReason: 'Application rejected due to DOB mismatch; refunded cash to customer.', collectedBy: 'emp-2', paidAt: ts(-16, '14:05') },
    { id: 'pay-12', receiptNumber: 'REV-2026-0001', applicationId: 'app-18', customerId: 'cust-03', entryType: 'Reversal' as const, amount: -257, govtFeePortion: -107, serviceChargePortion: -150, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, linkedPaymentId: 'pay-11', reversalReason: 'Refund against rejected PAN correction application SETU-2026-0118.', collectedBy: 'emp-1', paidAt: ts(-8, '12:00') },
    // Yesterday's collections
    { id: 'pay-13', receiptNumber: 'RCP-2026-0212', applicationId: 'app-16', customerId: 'cust-16', entryType: 'Payment' as const, amount: 200, govtFeePortion: 100, serviceChargePortion: 100, mode: 'PhonePe' as const, utrReference: '635998712345', upiSenderName: 'Salim Shaikh', reconciliationStatus: 'Unmatched' as const, collectedBy: 'emp-1', paidAt: ts(-1, '09:55') },
    { id: 'pay-14', receiptNumber: 'RCP-2026-0213', applicationId: 'app-12', customerId: 'cust-12', entryType: 'Payment' as const, amount: 150, govtFeePortion: 0, serviceChargePortion: 150, mode: 'Other UPI' as const, utrReference: '635991100234', upiSenderName: 'Nitin Mane (BHIM)', reconciliationStatus: 'Disputed' as const, collectedBy: 'emp-2', paidAt: ts(-1, '15:15'), remarks: 'Settlement shows ₹100 instead of ₹150 — verify screenshot.' },
    // Today's collections (visible immediately on Dashboard, Cash Book, Daily Closing!)
    { id: 'pay-15', receiptNumber: 'RCP-2026-0214', applicationId: 'app-14', customerId: 'cust-14', entryType: 'Payment' as const, amount: 50, govtFeePortion: 15, serviceChargePortion: 35, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-3', paidAt: ts(0, '10:55') },
    { id: 'pay-16', receiptNumber: 'RCP-2026-0215', applicationId: 'app-15', customerId: 'cust-15', entryType: 'Payment' as const, amount: 100, govtFeePortion: 34, serviceChargePortion: 66, mode: 'Google Pay' as const, utrReference: '636012345678', upiSenderName: 'Aishwarya Joshi', reconciliationStatus: 'Unmatched' as const, collectedBy: 'emp-2', paidAt: ts(0, '12:15') },
    { id: 'pay-17', receiptNumber: 'RCP-2026-0216', applicationId: 'app-19', customerId: 'cust-09', entryType: 'Payment' as const, amount: 400, govtFeePortion: 200, serviceChargePortion: 200, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-3', paidAt: ts(0, '13:20') },
    { id: 'pay-18', receiptNumber: 'RCP-2026-0217', applicationId: 'app-06', customerId: 'cust-06', entryType: 'Payment' as const, amount: 350, govtFeePortion: 0, serviceChargePortion: 350, mode: 'PhonePe' as const, utrReference: '636087654321', upiSenderName: 'Anita More', reconciliationStatus: 'Matched' as const, reconciledAt: ts(0, '14:10'), reconciledBy: 'emp-1', collectedBy: 'emp-1', paidAt: ts(0, '13:45'), remarks: 'Balance service charge received.' },
    { id: 'pay-19', receiptNumber: 'RCP-2026-0218', applicationId: 'app-02', customerId: 'cust-02', entryType: 'Payment' as const, amount: 104, govtFeePortion: 0, serviceChargePortion: 104, mode: 'Cash' as const, reconciliationStatus: 'Not Applicable' as const, collectedBy: 'emp-2', paidAt: ts(0, '14:30'), remarks: 'Final balance cleared.' },
    { id: 'pay-20', receiptNumber: 'ADJ-2026-0001', applicationId: 'app-08', customerId: 'cust-08', entryType: 'Adjustment' as const, amount: 50, govtFeePortion: 0, serviceChargePortion: 50, mode: 'Google Pay' as const, utrReference: '636055443322', upiSenderName: 'Kavita S', reconciliationStatus: 'Unmatched' as const, linkedPaymentId: 'pay-06', remarks: 'Extra Form-16 computation adjustment.', collectedBy: 'emp-1', paidAt: ts(0, '15:05') },
  ]

  const expenses = [
    { id: 'exp-01', expenseNo: 'EXP-2026-0051', date: d(-3), category: 'Portal Wallet Top-up' as const, description: 'Aaple Sarkar MahaIT wallet recharge', vendor: 'MahaOnline Portal', amount: 5000, mode: 'Bank Transfer' as const, referenceNo: 'NEFT8910234', recordedBy: 'emp-1', entryType: 'Expense' as const, createdAt: ts(-3, '10:00') },
    { id: 'exp-02', expenseNo: 'EXP-2026-0052', date: d(-2), category: 'Printing & Stationery' as const, description: 'A4 Bond paper (4 reams) & Toner refill', vendor: 'Shree Stationers', amount: 1450, mode: 'Cash' as const, recordedBy: 'emp-2', entryType: 'Expense' as const, createdAt: ts(-2, '13:30') },
    { id: 'exp-03', expenseNo: 'EXP-2026-0053', date: d(-2), category: 'Internet' as const, description: 'Monthly fiber broadband bill', vendor: 'JioFiber Business', amount: 1179, mode: 'PhonePe' as const, referenceNo: '635877001122', recordedBy: 'emp-1', entryType: 'Expense' as const, createdAt: ts(-2, '15:20') },
    { id: 'exp-04', expenseNo: 'EXP-2026-0054', date: d(-1), category: 'Electricity' as const, description: 'Office MSEB monthly bill', vendor: 'MSEDCL', amount: 2380, mode: 'Google Pay' as const, referenceNo: '635912340099', recordedBy: 'emp-1', entryType: 'Expense' as const, createdAt: ts(-1, '11:40') },
    { id: 'exp-05', expenseNo: 'EXP-2026-0055', date: d(0), category: 'Refreshments' as const, description: 'Tea & drinking water jar for counter', vendor: 'Local Vendor', amount: 180, mode: 'Cash' as const, recordedBy: 'emp-3', entryType: 'Expense' as const, createdAt: ts(0, '11:30') },
    { id: 'exp-06', expenseNo: 'EXP-2026-0056', date: d(0), category: 'Maintenance' as const, description: 'Scanner roller cleaning kit', vendor: 'TechFix Pune', amount: 350, mode: 'Cash' as const, recordedBy: 'emp-2', entryType: 'Expense' as const, createdAt: ts(0, '14:10') },
    { id: 'exp-07', expenseNo: 'EXP-2026-0057', date: d(-5), category: 'Rent' as const, description: 'Monthly shop rent — December', vendor: 'Kulkarni Properties', amount: 12000, mode: 'Bank Transfer' as const, referenceNo: 'IMPS990122', recordedBy: 'emp-1', entryType: 'Expense' as const, createdAt: ts(-5, '09:30') },
  ]

  const cashBook = [
    { id: 'cb-01', date: d(-2), timestamp: ts(-2, '09:00'), type: 'Opening Float' as const, referenceNo: 'OPN-' + d(-2), description: 'Carried forward drawer float', cashIn: 4500, cashOut: 0, recordedBy: 'emp-1' },
    { id: 'cb-02', date: d(-2), timestamp: ts(-2, '13:30'), type: 'Expense' as const, referenceNo: 'EXP-2026-0052', description: 'A4 Bond paper (4 reams) & Toner refill', cashIn: 0, cashOut: 1450, linkedExpenseId: 'exp-02', recordedBy: 'emp-2' },
    { id: 'cb-03', date: d(-1), timestamp: ts(-1, '09:00'), type: 'Opening Float' as const, referenceNo: 'OPN-' + d(-1), description: 'Opening cash drawer balance', cashIn: 3050, cashOut: 0, recordedBy: 'emp-1' },
    { id: 'cb-04', date: d(0), timestamp: ts(0, '09:00'), type: 'Opening Float' as const, referenceNo: 'OPN-' + today, description: 'Morning opening cash drawer balance', cashIn: 3050, cashOut: 0, recordedBy: 'emp-1' },
    { id: 'cb-05', date: d(0), timestamp: ts(0, '10:55'), type: 'Customer Receipt' as const, referenceNo: 'RCP-2026-0214', description: 'Ganesh Thorat — 7/12 Extract', cashIn: 50, cashOut: 0, linkedPaymentId: 'pay-15', recordedBy: 'emp-3' },
    { id: 'cb-06', date: d(0), timestamp: ts(0, '11:30'), type: 'Expense' as const, referenceNo: 'EXP-2026-0055', description: 'Tea & drinking water jar for counter', cashIn: 0, cashOut: 180, linkedExpenseId: 'exp-05', recordedBy: 'emp-3' },
    { id: 'cb-07', date: d(0), timestamp: ts(0, '13:20'), type: 'Customer Receipt' as const, referenceNo: 'RCP-2026-0216', description: 'Vikram Kale — Learning DL Assist', cashIn: 400, cashOut: 0, linkedPaymentId: 'pay-17', recordedBy: 'emp-3' },
    { id: 'cb-08', date: d(0), timestamp: ts(0, '14:10'), type: 'Expense' as const, referenceNo: 'EXP-2026-0056', description: 'Scanner roller cleaning kit', cashIn: 0, cashOut: 350, linkedExpenseId: 'exp-06', recordedBy: 'emp-2' },
    { id: 'cb-09', date: d(0), timestamp: ts(0, '14:30'), type: 'Customer Receipt' as const, referenceNo: 'RCP-2026-0218', description: 'Snehal Pawar — Caste Cert final balance', cashIn: 104, cashOut: 0, linkedPaymentId: 'pay-19', recordedBy: 'emp-2' },
  ]

  const upiSettlements = [
    { id: 'upi-01', settlementDate: d(-14), app: 'Google Pay' as const, utrReference: '634901238812', payerName: 'SNEHAL PAWAR', amount: 150, matchedPaymentId: 'pay-02', status: 'Matched' as const },
    { id: 'upi-02', settlementDate: d(-9), app: 'PhonePe' as const, utrReference: '635412980045', payerName: 'MAHESH SHINDE', amount: 200, matchedPaymentId: 'pay-03', status: 'Matched' as const },
    { id: 'upi-03', settlementDate: d(-6), app: 'Google Pay' as const, utrReference: '635788112233', payerName: 'ANITA MORE', amount: 1500, matchedPaymentId: 'pay-05', status: 'Matched' as const },
    { id: 'upi-04', settlementDate: d(-5), app: 'PhonePe' as const, utrReference: '635812349900', payerName: 'KAVITA SAWANT', amount: 300, matchedPaymentId: 'pay-06', status: 'Matched' as const },
    { id: 'upi-05', settlementDate: d(-1), app: 'PhonePe' as const, utrReference: '635998712345', payerName: 'SALIM SHAIKH', amount: 200, status: 'Unmatched' as const, note: 'Present in PhonePe settlement export; ready to match.' },
    { id: 'upi-06', settlementDate: d(-1), app: 'Other UPI' as const, utrReference: '635991100234', payerName: 'NITIN MANE', amount: 100, matchedPaymentId: 'pay-14', status: 'Disputed' as const, note: 'Amount mismatch: Bank received ₹100 vs ERP ₹150.' },
    { id: 'upi-07', settlementDate: d(0), app: 'Google Pay' as const, utrReference: '636012345678', payerName: 'AISHWARYA JOSHI', amount: 100, status: 'Unmatched' as const, note: 'Same-day settlement; verify and match.' },
    { id: 'upi-08', settlementDate: d(0), app: 'PhonePe' as const, utrReference: '636087654321', payerName: 'ANITA MORE', amount: 350, matchedPaymentId: 'pay-18', status: 'Matched' as const },
    { id: 'upi-09', settlementDate: d(0), app: 'Google Pay' as const, utrReference: '636055443322', payerName: 'KAVITA S', amount: 50, status: 'Unmatched' as const, note: 'Adjustment receipt pending verification.' },
    { id: 'upi-10', settlementDate: d(0), app: 'Other UPI' as const, utrReference: '636099887766', payerName: 'UNKNOWN WALK-IN', amount: 120, status: 'Unmatched' as const, note: 'Unidentified credit in QR settlement — verify counter slip.' },
  ]

  const dailyClosings = [
    {
      id: 'dc-01',
      date: d(-2),
      revision: 1,
      openingCash: 4500,
      cashReceipts: 0,
      cashRefunds: 0,
      cashExpenses: 1450,
      cashBankDeposits: 0,
      expectedCash: 3050,
      actualCash: 3050,
      variance: 0,
      denominations: { '500': 5, '200': 2, '100': 1, '50': 1 },
      upiTotals: { googlePay: 0, phonePe: 0, otherUpi: 0, unmatchedCount: 0 },
      totalApplicationsCreated: 2,
      remarks: 'Exact drawer match. Verified by Sameer Bhaiya.',
      status: 'Closed' as const,
      closedBy: 'emp-1',
      closedAt: ts(-2, '20:15'),
    },
    {
      id: 'dc-02',
      date: d(-1),
      revision: 1,
      openingCash: 3050,
      cashReceipts: 0,
      cashRefunds: 0,
      cashExpenses: 0,
      cashBankDeposits: 0,
      expectedCash: 3050,
      actualCash: 3050,
      variance: 0,
      denominations: { '500': 5, '200': 2, '100': 1, '50': 1 },
      upiTotals: { googlePay: 0, phonePe: 200, otherUpi: 150, unmatchedCount: 2 },
      totalApplicationsCreated: 2,
      remarks: 'Cash exact. Two UPI entries pending next-day settlement match.',
      status: 'Closed' as const,
      closedBy: 'emp-2',
      closedAt: ts(-1, '20:05'),
    },
  ]

  const notifications = [
    { id: 'ntf-01', type: 'Follow-up Due' as const, severity: 'warning' as const, title: '5 follow-ups scheduled for today', message: 'Includes Caste Certificate (Snehal Pawar), Gumasta Pickup (Mahesh Shinde), and FSSAI tracking.', relatedRoute: '/applications', channelReadiness: ['In-App' as const, 'WhatsApp' as const], read: false, createdAt: ts(0, '09:05') },
    { id: 'ntf-02', type: 'Overdue Application' as const, severity: 'critical' as const, title: 'Solvency Certificate overdue (SETU-2026-0117)', message: 'Suresh Jadhav application crossed expected delivery date. Check Aaple Sarkar status.', relatedRoute: '/applications', relatedEntityId: 'app-17', channelReadiness: ['In-App' as const, 'WhatsApp' as const], read: false, createdAt: ts(0, '09:15') },
    { id: 'ntf-03', type: 'UPI Discrepancy' as const, severity: 'critical' as const, title: 'UPI Amount Mismatch — ₹50 difference', message: 'UTR 635991100234 (Nitin Mane) settled ₹100 against ERP record ₹150.', relatedRoute: '/upi-reconciliation', relatedEntityId: 'pay-14', channelReadiness: ['In-App' as const, 'Email' as const], read: false, createdAt: ts(0, '10:00') },
    { id: 'ntf-04', type: 'Pending Due' as const, severity: 'warning' as const, title: 'Ready applications with unpaid dues', message: 'Mahesh Shinde (₹250), Nitin Mane (₹100), Ganesh Thorat (₹80) are ready for delivery.', relatedRoute: '/dues', channelReadiness: ['In-App' as const, 'WhatsApp' as const], read: false, createdAt: ts(0, '11:30') },
    { id: 'ntf-05', type: 'Document Alert' as const, severity: 'info' as const, title: '1 rejected & 1 expired document need follow-up', message: 'Rohan Bhosale Aadhaar scan rejected (blurry); Snehal Pawar income proof expired.', relatedRoute: '/vault', channelReadiness: ['In-App' as const, 'WhatsApp' as const], read: true, createdAt: ts(-1, '16:40') },
    { id: 'ntf-06', type: 'Daily Closing' as const, severity: 'info' as const, title: 'Evening cash closing reminder', message: 'Verify physical denomination count and unmatched UPI credits before locking today.', relatedRoute: '/daily-closing', channelReadiness: ['In-App' as const, 'Email' as const], read: false, createdAt: ts(0, '15:30') },
    { id: 'ntf-07', type: 'System / Automation' as const, severity: 'success' as const, title: 'Phase 1 Local Mode Active', message: 'Supabase (Phase 2) & n8n Cloud Webhooks (Phase 3) contracts are ready in Settings → Integrations.', relatedRoute: '/settings', channelReadiness: ['In-App' as const], read: true, createdAt: ts(-2, '09:00') },
  ]

  const auditLogs = [
    { id: 'aud-01', timestamp: ts(-8, '12:00'), actorId: 'emp-1', actorName: 'Sameer Bhaiya', action: 'REVERSAL_CREATED' as const, entityType: 'Payment' as const, entityId: 'REV-2026-0001', summary: 'Created reversal REV-2026-0001 (-₹257) linked to RCP-2026-0211 due to DOB mismatch rejection.', before: { receiptNumber: 'RCP-2026-0211', amount: 257, isReversed: false }, after: { receiptNumber: 'RCP-2026-0211', isReversed: true, reversalEntry: 'REV-2026-0001', refundAmount: -257 } },
    { id: 'aud-02', timestamp: ts(-1, '20:05'), actorId: 'emp-2', actorName: 'Arbaz', action: 'DAY_CLOSED' as const, entityType: 'DailyClosing' as const, entityId: 'dc-02', summary: `Closed drawer for ${d(-1)} with expected ₹3,050 and actual ₹3,050 (variance ₹0).`, after: { expectedCash: 3050, actualCash: 3050, variance: 0 } },
    { id: 'aud-03', timestamp: ts(0, '11:20'), actorId: 'emp-2', actorName: 'Arbaz', action: 'STATUS_CHANGE' as const, entityType: 'Application' as const, entityId: 'SETU-2026-0112', summary: 'Updated Udyam Registration status from In Process to Ready.', before: { status: 'In Process' }, after: { status: 'Ready', govtAckNumber: 'UDYAM-MH-26-0098' } },
    { id: 'aud-04', timestamp: ts(0, '12:15'), actorId: 'emp-2', actorName: 'Arbaz', action: 'PAYMENT_RECORDED' as const, entityType: 'Payment' as const, entityId: 'RCP-2026-0215', summary: 'Recorded Google Pay advance ₹100 for Aishwarya Joshi (SETU-2026-0115).', after: { amount: 100, mode: 'Google Pay', utrReference: '636012345678' } },
    { id: 'aud-05', timestamp: ts(0, '14:10'), actorId: 'emp-1', actorName: 'Sameer Bhaiya', action: 'RECONCILE_MATCH' as const, entityType: 'UPI' as const, entityId: '636087654321', summary: 'Matched PhonePe settlement ₹350 with RCP-2026-0217 (Anita More).', before: { status: 'Unmatched' }, after: { status: 'Matched', paymentId: 'pay-18' } },
    { id: 'aud-06', timestamp: ts(0, '15:05'), actorId: 'emp-1', actorName: 'Sameer Bhaiya', action: 'ADJUSTMENT_CREATED' as const, entityType: 'Payment' as const, entityId: 'ADJ-2026-0001', summary: 'Posted positive adjustment +₹50 for Kavita Sawant ITR extra Form-16 computation.', after: { linkedPaymentId: 'pay-06', amount: 50, mode: 'Google Pay' } },
  ]

  const settings = {
    isDemoProfile: false,
    centerName: 'SAMEER XEROX & COMPUTER CSC CENTER',
    centerCode: 'MH-ASHTI-CSC',
    ownerName: 'Sameer',
    phone: '8625820706',
    email: '',
    address: 'Near Chhatrapati Chowk, Ashti',
    district: 'Beed',
    state: 'Maharashtra',
    pincode: '414203',
    gstOrLicenseNo: 'CSC / SETU SERVICE CENTER',
    receiptPrefix: 'RCP-2026',
    appPrefix: 'SETU-2026',
    receiptFooterNote: 'Government / statutory fees are remitted to respective government portals. Please retain this official receipt for certificate delivery and future reference.',
    rules: {
      allowPartialPayments: true,
      requireUtrForUpi: true,
      requireReversalReason: true,
      lockClosedDays: true,
      defaultFollowUpDays: 3,
      openingCashDefault: 3000,
    },
    automationPreferences: {
      whatsappOnApplicationCreated: true,
      whatsappOnReadyForDelivery: true,
      whatsappOnDueReminder: true,
      emailDailyClosingSummary: true,
      emailHighValueReversalAlert: true,
    },
  }

  return {
    employees,
    customers,
    documents,
    services,
    applications,
    payments,
    cashBook,
    expenses,
    upiSettlements,
    dailyClosings,
    notifications,
    auditLogs,
    settings,
    activeEmployeeId: 'emp-1',
  }
}
