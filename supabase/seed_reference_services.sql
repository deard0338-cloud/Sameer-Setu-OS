-- =============================================================================
-- SETU SMART ERP — Optional Reference Seed (NO citizen PII, NO passwords, NO OTPs)
-- Run manually AFTER migrations 001–005 if you want the 30 pre-configured services
-- and placeholder business_settings row pre-populated.
-- =============================================================================

INSERT INTO public.business_settings (
  id, is_demo_profile, center_name, center_code, owner_name, phone, email,
  address, district, state, pincode, gst_or_license_no, receipt_prefix, app_prefix
) VALUES (
  TRUE, TRUE, 'Setu Kendra (Replace in Settings)', 'MH-CENTER-001',
  '', '', '', '', '', 'Maharashtra', '', '', 'RCP-2026', 'SETU-2026'
) ON CONFLICT (id) DO NOTHING;

-- 30 Configurable Setu Services (Govt fee kept strictly separate from service charge)
INSERT INTO public.services (code, name, category, govt_fee, service_charge, turnaround_days, portal_name, active, description)
VALUES
  ('CERT-INC', 'Income Certificate', 'Certificates', 34, 120, 7, 'Aaple Sarkar', TRUE, 'Annual family income certificate for scholarships and schemes.'),
  ('CERT-CAS', 'Caste Certificate', 'Certificates', 34, 220, 21, 'Aaple Sarkar', TRUE, 'Fresh or renewed caste certificate from SDO office.'),
  ('CERT-DOM', 'Domicile & Nationality Certificate', 'Certificates', 34, 170, 15, 'Aaple Sarkar', TRUE, 'State residence and Indian nationality proof.'),
  ('CERT-NCL', 'Non-Creamy Layer Certificate', 'Certificates', 34, 250, 21, 'Aaple Sarkar', TRUE, 'Required for OBC/VJNT/SBC reservations.'),
  ('CERT-EWS', 'EWS Certificate', 'Certificates', 34, 220, 15, 'Aaple Sarkar', TRUE, 'Economically Weaker Section eligibility certificate.'),
  ('CERT-AGE', 'Age & Nationality Certificate', 'Certificates', 34, 150, 10, 'Aaple Sarkar', TRUE, NULL),
  ('CERT-BIR', 'Birth Certificate (Online Copy)', 'Certificates', 50, 100, 5, 'CRS / Municipal', TRUE, NULL),
  ('CERT-DEA', 'Death Certificate (Online Copy)', 'Certificates', 50, 100, 5, 'CRS / Municipal', TRUE, NULL),
  ('ID-PAN-NEW', 'New PAN Card (NSDL)', 'Identity & KYC', 107, 143, 12, 'NSDL / Protean', TRUE, NULL),
  ('ID-PAN-COR', 'PAN Card Correction / Reprint', 'Identity & KYC', 107, 150, 14, 'NSDL / UTI', TRUE, NULL),
  ('ID-VOT-NEW', 'Voter ID Registration (Form 6)', 'Identity & KYC', 0, 100, 25, 'NVSP / ECI', TRUE, NULL),
  ('ID-VOT-COR', 'Voter ID Address / Name Update', 'Identity & KYC', 0, 100, 20, 'NVSP / ECI', TRUE, NULL),
  ('ID-PASS', 'Passport Fresh / Renewal Assist', 'Identity & KYC', 1500, 350, 30, 'Passport Seva', TRUE, NULL),
  ('ID-RATION', 'Ration Card Name Add / Delete', 'Identity & KYC', 25, 150, 18, 'MahaFood', TRUE, NULL),
  ('REV-712', 'Digital Signed 7/12 Extract', 'Revenue & Land', 15, 35, 1, 'Mahabhulekh', TRUE, NULL),
  ('REV-8A', 'Digital 8A Khata Extract', 'Revenue & Land', 15, 35, 1, 'Mahabhulekh', TRUE, NULL),
  ('REV-FARM', 'Shetkari (Farmer) Certificate', 'Revenue & Land', 34, 200, 14, 'Aaple Sarkar', TRUE, NULL),
  ('REV-SOLV', 'Solvency Certificate', 'Revenue & Land', 50, 350, 21, 'Aaple Sarkar', TRUE, NULL),
  ('REV-GAZ', 'Gazette Name Change Filing', 'Revenue & Land', 540, 360, 30, 'MahaGazette', TRUE, NULL),
  ('LIC-SHP', 'Shop Act License (Gumasta)', 'Licenses & Permits', 100, 350, 7, 'Aaple Sarkar Labour', TRUE, NULL),
  ('LIC-UDY', 'Udyam MSME Registration', 'Licenses & Permits', 0, 250, 2, 'Udyam Portal', TRUE, NULL),
  ('LIC-FSS', 'FSSAI Basic Food Registration', 'Licenses & Permits', 100, 400, 10, 'FoSCoS FSSAI', TRUE, NULL),
  ('LIC-DL-LR', 'Learning Driving License Assist', 'Licenses & Permits', 200, 200, 5, 'Parivahan Sarathi', TRUE, NULL),
  ('LIC-POL', 'Police Clearance Certificate (PCC)', 'Licenses & Permits', 100, 250, 15, 'Aaple Sarkar Police', TRUE, NULL),
  ('SCH-SEN', 'Senior Citizen Certificate', 'Welfare Schemes', 34, 120, 10, 'Aaple Sarkar', TRUE, NULL),
  ('SCH-PMK', 'PM-KISAN KYC & Registration', 'Welfare Schemes', 0, 100, 7, 'PM-KISAN Portal', TRUE, NULL),
  ('SCH-AYU', 'Ayushman Bharat PMJAY Card', 'Welfare Schemes', 0, 80, 3, 'NHA BIS Portal', TRUE, NULL),
  ('SCH-MAHA', 'MahaDBT Scholarship Application', 'Welfare Schemes', 0, 150, 5, 'MahaDBT', TRUE, NULL),
  ('TAX-ITR', 'ITR Filing (Salaried / Basic)', 'Tax & Filing', 0, 600, 3, 'Income Tax e-Filing', TRUE, NULL),
  ('TAX-GST', 'GST Registration Assist', 'Tax & Filing', 0, 1200, 7, 'GST Portal', FALSE, 'Temporarily paused pending CA empanelment.')
ON CONFLICT (code) DO NOTHING;

-- Sample normalized required document mappings
WITH req(code, doc_type, ord) AS (
  VALUES
    ('CERT-INC', 'Aadhaar Card'::public.document_type, 1),
    ('CERT-INC', 'Ration Card'::public.document_type, 2),
    ('CERT-INC', 'Income Proof'::public.document_type, 3),
    ('CERT-INC', 'Passport Photo'::public.document_type, 4),
    ('CERT-CAS', 'Aadhaar Card'::public.document_type, 1),
    ('CERT-CAS', 'School LC / Bonafide'::public.document_type, 2),
    ('CERT-CAS', 'Caste / Old Certificate'::public.document_type, 3),
    ('CERT-CAS', 'Ration Card'::public.document_type, 4),
    ('CERT-DOM', 'Aadhaar Card'::public.document_type, 1),
    ('CERT-DOM', 'School LC / Bonafide'::public.document_type, 2),
    ('CERT-DOM', 'Ration Card'::public.document_type, 3),
    ('CERT-DOM', 'Passport Photo'::public.document_type, 4),
    ('ID-PAN-NEW', 'Aadhaar Card'::public.document_type, 1),
    ('ID-PAN-NEW', 'Passport Photo'::public.document_type, 2),
    ('ID-PAN-NEW', 'Signature'::public.document_type, 3),
    ('ID-PASS', 'Aadhaar Card'::public.document_type, 1),
    ('ID-PASS', 'PAN Card'::public.document_type, 2),
    ('ID-PASS', 'School LC / Bonafide'::public.document_type, 3),
    ('ID-PASS', 'Bank Passbook'::public.document_type, 4),
    ('REV-712', 'Land Record (7/12)'::public.document_type, 1),
    ('REV-712', 'Aadhaar Card'::public.document_type, 2),
    ('LIC-SHP', 'Aadhaar Card'::public.document_type, 1),
    ('LIC-SHP', 'PAN Card'::public.document_type, 2),
    ('LIC-SHP', 'Electricity Bill'::public.document_type, 3),
    ('LIC-SHP', 'Passport Photo'::public.document_type, 4),
    ('LIC-UDY', 'Aadhaar Card'::public.document_type, 1),
    ('LIC-UDY', 'PAN Card'::public.document_type, 2),
    ('LIC-UDY', 'Bank Passbook'::public.document_type, 3)
)
INSERT INTO public.service_document_requirements (service_id, doc_type, sort_order)
SELECT s.id, r.doc_type, r.ord
FROM req r
JOIN public.services s ON s.code = r.code
ON CONFLICT (service_id, doc_type) DO NOTHING;
