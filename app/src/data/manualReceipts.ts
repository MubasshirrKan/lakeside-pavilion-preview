// Generated from scratchpad/receipts/data.py: the manual bank-transfer receipts used by the
// payment-reconciliation demo (seeded investors, orders and payments; statement rows for matching).
// Fictional banks and people. Receipt images live in public/uploads/receipts/.

export interface ManualReceipt {
  no: number;
  id: string;
  name: string;
  nameBn: string;
  bank: 'SDB' | 'DCB' | 'STB';
  bankName: string;
  fromAccount: string;
  fromMasked: string;
  at: string;
  amount: number;
  trxId: string;
  phone: string;
  image: string;
}

export const MANUAL_RECEIPT_DATE = '2026-10-31';
export const COLLECTION_ACCOUNT = '1501-2034-5678-901';
export const COLLECTION_BANK = 'Shapla Digital Bank PLC';

export const MANUAL_RECEIPTS: ManualReceipt[] = [
  { no: 1, id: 'rcpt-01', name: 'Sumaiya Rahman', nameBn: 'সুমাইয়া রহমান', bank: 'DCB', bankName: 'Doyel Commerce Bank PLC', fromAccount: '0112 3345 7781 02', fromMasked: '0112 **** 8102', at: '2026-10-31T09:05:41+06:00', amount: 10000, trxId: 'DCBFT26304190', phone: '+8801711456001', image: '/uploads/receipts/rcpt-01.webp' },
  { no: 2, id: 'rcpt-02', name: 'Arif Chowdhury', nameBn: 'আরিফ চৌধুরী', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0071 2210 4', fromMasked: '2041 **** 2104', at: '2026-10-31T09:27:12+06:00', amount: 50000, trxId: 'SDBFT26304285', phone: '+8801819456002', image: '/uploads/receipts/rcpt-02.webp' },
  { no: 3, id: 'rcpt-03', name: 'Tahmina Haque', nameBn: 'তাহমিনা হক', bank: 'STB', bankName: 'Sundarban Trust Bank PLC', fromAccount: '3302 9981 4470 1', fromMasked: '3302 **** 4701', at: '2026-10-31T09:58:03+06:00', amount: 445500, trxId: 'STBFT26304508', phone: '+8801915456003', image: '/uploads/receipts/rcpt-03.webp' },
  { no: 4, id: 'rcpt-04', name: 'Mehedi Hasan', nameBn: 'মেহেদী হাসান', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0098 3345 6', fromMasked: '2041 **** 3456', at: '2026-10-31T10:21:55+06:00', amount: 110000, trxId: 'SDBFT26304559', phone: '+8801611456004', image: '/uploads/receipts/rcpt-04.webp' },
  { no: 5, id: 'rcpt-05', name: 'Farhana Yasmin', nameBn: 'ফারহানা ইয়াসমিন', bank: 'DCB', bankName: 'Doyel Commerce Bank PLC', fromAccount: '0112 5570 1198 07', fromMasked: '0112 **** 9807', at: '2026-10-31T11:03:28+06:00', amount: 240000, trxId: 'DCBFT26304738', phone: '+8801711456005', image: '/uploads/receipts/rcpt-05.webp' },
  { no: 6, id: 'rcpt-06', name: 'Md. Rafiqul Islam', nameBn: 'মো. রফিকুল ইসলাম', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0025 8831 7', fromMasked: '2041 **** 8317', at: '2026-10-31T11:42:17+06:00', amount: 495000, trxId: 'SDBFT26304833', phone: '+8801712456006', image: '/uploads/receipts/rcpt-06.webp' },
  { no: 7, id: 'rcpt-07', name: 'Md. Rafiqul Islam', nameBn: 'মো. রফিকুল ইসলাম', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0025 8831 7', fromMasked: '2041 **** 8317', at: '2026-10-31T11:42:17+06:00', amount: 495000, trxId: 'SDBFT26304970', phone: '+8801712456006', image: '/uploads/receipts/rcpt-07.webp' },
  { no: 8, id: 'rcpt-08', name: 'Md. Rafiqul Islam', nameBn: 'মো. রফিকুল ইসলাম', bank: 'DCB', bankName: 'Doyel Commerce Bank PLC', fromAccount: '0112 8821 0034 11', fromMasked: '0112 **** 3411', at: '2026-10-31T11:42:17+06:00', amount: 445500, trxId: 'DCBFT26305149', phone: '+8801811456008', image: '/uploads/receipts/rcpt-08.webp' },
  { no: 9, id: 'rcpt-09', name: 'Md. Rafiqul Islam', nameBn: 'মো. রফিকুল ইসলাম', bank: 'STB', bankName: 'Sundarban Trust Bank PLC', fromAccount: '3302 4410 7725 9', fromMasked: '3302 **** 7259', at: '2026-10-31T11:42:17+06:00', amount: 30000, trxId: 'STBFT26305330', phone: '+8801911456009', image: '/uploads/receipts/rcpt-09.webp' },
  { no: 10, id: 'rcpt-10', name: 'Md. Rafiqul Islam', nameBn: 'মো. রফিকুল ইসলাম', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0066 1902 3', fromMasked: '2041 **** 9023', at: '2026-10-31T11:42:17+06:00', amount: 100000, trxId: 'SDBFT26305381', phone: '+8801611456010', image: '/uploads/receipts/rcpt-10.webp' },
  { no: 11, id: 'rcpt-11', name: 'Nusrat Jahan', nameBn: 'নুসরাত জাহান', bank: 'STB', bankName: 'Sundarban Trust Bank PLC', fromAccount: '3302 1150 8893 2', fromMasked: '3302 **** 8932', at: '2026-10-31T12:14:49+06:00', amount: 495000, trxId: 'STBFT26305604', phone: '+8801711456011', image: '/uploads/receipts/rcpt-11.webp' },
  { no: 12, id: 'rcpt-12', name: 'Kamrul Ahsan', nameBn: 'কামরুল আহসান', bank: 'DCB', bankName: 'Doyel Commerce Bank PLC', fromAccount: '0112 6611 2203 05', fromMasked: '0112 **** 0305', at: '2026-10-31T12:40:06+06:00', amount: 60000, trxId: 'DCBFT26305697', phone: '+8801819456012', image: '/uploads/receipts/rcpt-12.webp' },
  { no: 13, id: 'rcpt-13', name: 'Sabbir Hossain', nameBn: 'সাব্বির হোসেন', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0119 7730 8', fromMasked: '2041 **** 7308', at: '2026-10-31T13:08:37+06:00', amount: 150000, trxId: 'SDBFT26305792', phone: '+8801915456013', image: '/uploads/receipts/rcpt-13.webp' },
  { no: 14, id: 'rcpt-14', name: 'Rokeya Begum', nameBn: 'রোকেয়া বেগম', bank: 'STB', bankName: 'Sundarban Trust Bank PLC', fromAccount: '3302 7768 0012 4', fromMasked: '3302 **** 0124', at: '2026-10-31T13:35:19+06:00', amount: 80000, trxId: 'STBFT26306015', phone: '+8801611456014', image: '/uploads/receipts/rcpt-14.webp' },
  { no: 15, id: 'rcpt-15', name: 'Imran Kabir', nameBn: 'ইমরান কবির', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0142 5519 0', fromMasked: '2041 **** 5190', at: '2026-10-31T14:02:58+06:00', amount: 300000, trxId: 'SDBFT26306066', phone: '+8801712456015', image: '/uploads/receipts/rcpt-15.webp' },
  { no: 16, id: 'rcpt-16', name: 'Shahana Parvin', nameBn: 'শাহানা পারভীন', bank: 'DCB', bankName: 'Doyel Commerce Bank PLC', fromAccount: '0112 9034 7716 09', fromMasked: '0112 **** 1609', at: '2026-10-31T14:31:44+06:00', amount: 445500, trxId: 'DCBFT26306245', phone: '+8801811456016', image: '/uploads/receipts/rcpt-16.webp' },
  { no: 17, id: 'rcpt-17', name: 'Tanvir Alam', nameBn: 'তানভীর আলম', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0187 6604 2', fromMasked: '2041 **** 6042', at: '2026-10-31T15:06:21+06:00', amount: 40000, trxId: 'SDBFT26306340', phone: '+8801911456017', image: '/uploads/receipts/rcpt-17.webp' },
  { no: 18, id: 'rcpt-18', name: 'Jannatul Ferdous', nameBn: 'জান্নাতুল ফেরদৌস', bank: 'STB', bankName: 'Sundarban Trust Bank PLC', fromAccount: '3302 3391 5506 7', fromMasked: '3302 **** 5067', at: '2026-10-31T15:44:10+06:00', amount: 230000, trxId: 'STBFT26306563', phone: '+8801711456018', image: '/uploads/receipts/rcpt-18.webp' },
  { no: 19, id: 'rcpt-19', name: 'Rashed Khan', nameBn: 'রাশেদ খান', bank: 'DCB', bankName: 'Doyel Commerce Bank PLC', fromAccount: '0112 2278 9940 03', fromMasked: '0112 **** 4003', at: '2026-10-31T16:19:33+06:00', amount: 20000, trxId: 'DCBFT26306656', phone: '+8801819456019', image: '/uploads/receipts/rcpt-19.webp' },
  { no: 20, id: 'rcpt-20', name: 'Mitu Akter', nameBn: 'মিতু আক্তার', bank: 'SDB', bankName: 'Shapla Digital Bank PLC', fromAccount: '2041 0203 1187 5', fromMasked: '2041 **** 1875', at: '2026-10-31T16:58:02+06:00', amount: 495000, trxId: 'SDBFT26306751', phone: '+8801915456020', image: '/uploads/receipts/rcpt-20.webp' },
];
