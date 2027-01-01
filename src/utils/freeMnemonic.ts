/**
 * Free, zero-API-key client-side word-root (etymology / morpheme) analyzer.
 * Works 100% offline inside any browser, including standalone local HTML files.
 *
 * Strategy:
 *   1. Curated TOEIC etymology dictionary (accurate Latin/Greek/French roots & word families).
 *   2. Rule-based morpheme parser (prefix + root + suffix) with guardrails against false splits.
 *   3. Multi-word phrase analyzer (decomposes the main content word(s) inside a phrase).
 */

export type FreeMnemonicSource = 'local' | 'rules';

export interface FreeMnemonicResult {
  mnemonic: string;
  source: FreeMnemonicSource;
  note: string;
}

interface LocalRootEntry {
  primary: string;
  alt?: string;
}

const LOCAL_ROOT_MNEMONICS: Record<string, LocalRootEntry> = {
  // === Core TOEIC high-frequency etymologies ===
  postpone: {
    primary: 'POST (sau) + PONE (đặt) → đặt ra sau = trì hoãn',
    alt: 'Gốc PON/POS (đặt): cùng họ với deposit (đặt vào), propose (đặt ra trước = đề xuất), expose (đặt ra ngoài).',
  },
  postponement: {
    primary: 'POST (sau) + PONE (đặt) + -MENT (danh từ) → việc đặt ra sau = sự trì hoãn',
    alt: 'Gốc PON/POS (đặt) + hậu tố danh từ -MENT: cùng họ với postpone, deposit, proposal.',
  },
  reschedule: {
    primary: 'RE (lại) + SCHEDULE (lịch trình) → xếp lại lịch trình = dời lịch',
    alt: 'Tiền tố RE- (làm lại): cùng nhóm revise (xem lại), renew (gia hạn lại), relocate (chuyển lại chỗ mới).',
  },
  qualified: {
    primary: 'QUAL (phẩm chất) + -IFY (làm cho) + -ED (tính từ) → được làm cho có phẩm chất = đủ tiêu chuẩn',
    alt: 'Gốc QUAL (phẩm chất/loại): cùng họ với quality, qualification, disqualify.',
  },
  qualification: {
    primary: 'QUAL (phẩm chất) + -IF(Y) (tạo ra) + -ATION (danh từ) → bằng cấp, tiêu chuẩn năng lực',
    alt: 'Gốc QUAL (phẩm chất): liên hệ quality (chất lượng), qualified (đủ điều kiện).',
  },
  complimentary: {
    primary: 'Gốc Latin COMPLERE (làm đầy, hoàn tất lễ nghi → Ý complimento) + -ARY (tính từ) → lời khen trọn vẹn / quà tặng kèm miễn phí',
    alt: 'Phân biệt complimentary (miễn phí, khen ngợi) với complementary (bổ sung cho đủ cặp — cũng từ complere).',
  },
  discrepancy: {
    primary: 'DIS (lệch, khác) + CREP (lách cách/lệch âm) + -ANCY (danh từ) → sự lệch nhau = sự chênh lệch, bất nhất',
    alt: 'Tiền tố DIS- (tách ra, trái ngược): cùng nhóm disagree, disconnect, disregard.',
  },
  reimburse: {
    primary: 'RE (lại) + IM (vào trong) + BURSE (túi tiền, Latin bursa) → bỏ lại tiền vào ví = hoàn tiền',
    alt: 'Gốc BURS (ví tiền): cùng họ với bursary (học bổng), disburse (chi trả ra).',
  },
  reimbursement: {
    primary: 'RE (lại) + IM (vào) + BURSE (ví tiền) + -MENT (danh từ) → khoản tiền trả lại vào ví = sự hoàn tiền',
    alt: 'Từ gốc reimburse (hoàn tiền) + hậu tố -MENT chỉ sự việc/khoản tiền.',
  },
  mandatory: {
    primary: 'MAND (ra lệnh, giao phó) + -AT + -ORY (tính từ) → mang tính bắt buộc phải làm',
    alt: 'Gốc MAND (lệnh/uỷ quyền): cùng họ với command (ra lệnh), demand (yêu cầu), mandate (chỉ thị).',
  },
  renovate: {
    primary: 'RE (lại) + NOV (mới) + -ATE (động từ) → làm cho mới lại = cải tạo, tu sửa',
    alt: 'Gốc NOV (mới): cùng họ với novel (mới lạ), innovate (đổi mới), novice (người mới).',
  },
  renovation: {
    primary: 'RE (lại) + NOV (mới) + -ATION (danh từ) → việc làm mới lại = sự cải tạo, nâng cấp',
    alt: 'Gốc NOV (mới) + -ATION (danh từ): liên hệ innovate (đổi mới), renovate (tu sửa).',
  },
  tentative: {
    primary: 'TENT (thử, chạm thử, Latin tentare) + -IVE (tính từ) → mang tính thử nghiệm = dự kiến, tạm thời',
    alt: 'Gốc TENT (thử/nắm): cùng họ với attempt (cố gắng thử), temptation (cám dỗ).',
  },
  commence: {
    primary: 'COM (cùng) + INITIARE (bắt đầu, Latin initium) → cùng mở đầu = bắt đầu, khởi công',
    alt: 'Biến thể qua tiếng Pháp của com- + initiare: cùng họ với commencement (lễ khởi đầu/tốt nghiệp).',
  },
  prior: {
    primary: 'Gốc Latin PRIOR (đứng trước, sớm hơn) → trước đó, ưu tiên hơn',
    alt: 'Cùng gốc với priority (quyền ưu tiên), prioritize (ưu tiên hoá).',
  },
  priority: {
    primary: 'PRIOR (trước hơn) + -ITY (danh từ) → điều được đặt trước hết = sự ưu tiên',
    alt: 'Gốc PRIOR (đứng trước): liên hệ prior to (trước khi), prioritize (xếp ưu tiên).',
  },
  itinerary: {
    primary: 'Gốc Latin ITER (hành trình, lối đi) + -ARY (danh từ) → bản ghi hành trình = lịch trình chuyến đi',
    alt: 'Gốc ITER/IT (đi): cùng họ với itinerant (lưu động), exit (lối đi ra), transit (quá cảnh).',
  },
  adjacent: {
    primary: 'AD (kề bên) + JAC (nằm) + -ENT (tính từ) → nằm sát bên = liền kề, sát cạnh',
    alt: 'Tiền tố AD- (hướng tới, sát gần) + gốc JAC (nằm): nhớ cụm adjacent to (nằm sát cạnh).',
  },
  accommodate: {
    primary: 'AC (tới) + COM (cùng) + MOD (vừa vặn, mức độ) + -ATE (động từ) → điều chỉnh cho vừa = đáp ứng, chứa được',
    alt: 'Gốc MOD (khuôn mẫu/mức độ): cùng họ với modify (sửa đổi), moderate (vừa phải), commodity (hàng hoá).',
  },
  accommodation: {
    primary: 'AC (tới) + COM (cùng) + MOD (vừa vặn) + -ATION (danh từ) → chỗ ở, sự đáp ứng phù hợp',
    alt: 'Gốc MOD (mức độ vừa phải): liên hệ accommodate (đáp ứng/chứa), modify (điều chỉnh).',
  },
  expedite: {
    primary: 'EX (ra khỏi) + PED (bàn chân, như pedal) + -ITE (động từ) → gỡ vướng khỏi chân = đẩy nhanh, xúc tiến',
    alt: 'Gốc PED (chân): cùng họ với pedal (bàn đạp), pedestrian (người đi bộ), impede (cản chân = cản trở).',
  },
  eligible: {
    primary: 'E (ra) + LIG (chọn lựa) + -IBLE (có thể) → có thể được chọn ra = đủ điều kiện, hợp lệ',
    alt: 'Gốc LEG/LIG (chọn): cùng họ với elect (bầu chọn), select (lựa chọn), negligence (sự bỏ sót).',
  },
  significantly: {
    primary: 'SIGN (dấu hiệu) + -FIC (tạo) + -ANT (tính từ) + -LY (trạng từ) → nổi bật rõ rệt = một cách đáng kể',
    alt: 'Gốc SIGN (dấu hiệu/ý nghĩa): cùng họ với signal (tín hiệu), signature (chữ ký), signify (biểu thị).',
  },
  significant: {
    primary: 'SIGN (dấu hiệu) + -FIC (tạo) + -ANT (tính từ) → tạo dấu ấn lớn = đáng kể, quan trọng',
    alt: 'Gốc SIGN (dấu hiệu): liên hệ signature, designate, insignificance.',
  },
  signature: {
    primary: 'SIGN (dấu hiệu) + -ATURE (danh từ) → dấu ấn riêng của người viết = chữ ký',
    alt: 'Gốc SIGN (dấu): cùng họ với sign (ký/biển báo), assign (chỉ định), resign (từ chức).',
  },
  schedule: {
    primary: 'Gốc Hy Lạp/Latin SCHEDULA (mảnh giấy ghi chú nhỏ) → tờ ghi giờ = lịch trình, sắp lịch',
    alt: 'Liên hệ cụm on schedule (đúng lịch), ahead of schedule (sớm hơn lịch), reschedule (dời lịch).',
  },
  invoice: {
    primary: 'Gốc Pháp ENVOI (gửi đi) — chứng từ gửi kèm hàng ghi số tiền cần trả = hóa đơn',
    alt: 'Tiền tố IN-/EN- (đưa vào/gửi đi): nhớ phân biệt invoice (hóa đơn đòi tiền) và receipt (biên lai đã trả).',
  },
  receipt: {
    primary: 'RE (lại) + CEPT (nhận, cầm) → giấy xác nhận đã nhận tiền/hàng = biên lai',
    alt: 'Gốc CAP/CEPT (nắm/nhận): cùng họ với receive (nhận), accept (chấp nhận), concept (khái niệm).',
  },
  proposal: {
    primary: 'PRO (về phía trước) + POS (đặt) + -AL (danh từ) → điều đặt ra phía trước = bản đề xuất',
    alt: 'Gốc POS/PON (đặt): cùng họ với propose (đề xuất), postpone (hoãn), compose (soạn thảo).',
  },
  maintenance: {
    primary: 'MAIN (bàn tay, Latin manus) + TEN (giữ) + -ANCE (danh từ) → giữ vững bằng tay = sự bảo trì, duy trì',
    alt: 'Gốc MAN (tay) + TAIN/TEN (giữ): cùng họ với maintain (duy trì), retain (giữ lại), manual (thủ công).',
  },
  maintain: {
    primary: 'MAIN (bàn tay) + TAIN (giữ) → giữ vững trong tay = duy trì, bảo trì',
    alt: 'Gốc TAIN/TEN (giữ): cùng họ với contain (chứa), retain (giữ lại), sustain (duy trì bền vững).',
  },
  registration: {
    primary: 'RE (lại) + GEST (mang/ghi lại, Latin regesta ← gerere) + -ATION (danh từ) → việc ghi tên vào sổ = sự đăng ký',
    alt: 'Gốc GER/GEST (mang/ghi): cùng họ với register (đăng ký/sổ ghi), registry (cơ quan đăng ký).',
  },
  register: {
    primary: 'RE (lại) + GEST (mang/ghi vào sổ, Latin gerere) → ghi vào danh sách chính thức = đăng ký',
    alt: 'Cùng họ với registration (sự đăng ký), cash register (máy tính tiền).',
  },
  conference: {
    primary: 'CON (cùng nhau) + FER (mang lại) + -ENCE (danh từ) → cùng mang ý kiến đến bàn = hội nghị',
    alt: 'Gốc FER (mang/chuyển): cùng họ với transfer (chuyển), refer (tham chiếu), prefer (ưa hơn).',
  },
  supervisor: {
    primary: 'SUPER (ở trên) + VIS (nhìn) + -OR (người) → người nhìn từ trên xuống = người giám sát',
    alt: 'Gốc VIS/VID (nhìn): cùng họ với visible (nhìn thấy), vision (tầm nhìn), revise (xem lại).',
  },
  supervise: {
    primary: 'SUPER (ở trên) + VIS (nhìn) → quan sát từ cấp trên = giám sát, quản lý',
    alt: 'Tiền tố SUPER- (trên/vượt trội) + gốc VIS (nhìn): liên hệ supervisor, supervision.',
  },
  colleague: {
    primary: 'COL (cùng nhau) + LEAG (chọn/bổ nhiệm, Latin legare) → người cùng được cử làm việc = đồng nghiệp',
    alt: 'Tiền tố COL-/COM- (cùng nhau): cùng nhóm collaborate (hợp tác), coordinate (phối hợp).',
  },
  negotiate: {
    primary: 'NEG (không) + OT (nhàn rỗi, Latin otium) + -ATE (động từ) → không nhàn rỗi = làm ăn, đàm phán',
    alt: 'Cùng họ với negotiation (cuộc đàm phán), negotiable (có thể thương lượng).',
  },
  authorize: {
    primary: 'AUCTOR (người khởi tạo/có thẩm quyền, từ Latin augere = tăng thêm) + -IZE (động từ) → trao quyền chính thức = ủy quyền',
    alt: 'Gốc AUG/AUCT (tăng lên/gây dựng): cùng họ với authority (thẩm quyền), augment (tăng cường), authorization.',
  },
  implement: {
    primary: 'IM (vào trong) + PLE (lấp đầy) + -MENT → làm cho đầy đủ thành hiện thực = triển khai, thực hiện',
    alt: 'Gốc PLE (lấp đầy): cùng họ với complete (hoàn thành), supplement (bổ sung).',
  },
  submit: {
    primary: 'SUB (bên dưới) + MIT (gửi đi) → đặt xuống dưới để cấp trên duyệt = nộp, đệ trình',
    alt: 'Gốc MIT/MISS (gửi): cùng họ với transmit (truyền đi), permit (cho phép), mission (nhiệm vụ).',
  },
  notify: {
    primary: 'NOT (biết, dấu hiệu) + -IFY (làm cho) → làm cho biết = thông báo',
    alt: 'Gốc NOT (biết/ghi chú): cùng họ với notice (thông báo), notable (đáng chú ý), denote (chỉ rõ).',
  },
  confirm: {
    primary: 'CON (hoàn toàn) + FIRM (chắc chắn) → làm cho chắc hẳn = xác nhận',
    alt: 'Gốc FIRM (vững chắc): cùng họ với affirm (khẳng định), firm (cứng cáp/công ty).',
  },
  confirmation: {
    primary: 'CON (hoàn toàn) + FIRM (chắc chắn) + -ATION (danh từ) → sự/thư xác nhận',
    alt: 'Gốc FIRM (vững chắc): liên hệ confirm (xác nhận), affirm (khẳng định).',
  },
  reserve: {
    primary: 'RE (lại) + SERV (giữ, bảo vệ) → giữ riêng lại cho sau = đặt trước, dự trữ',
    alt: 'Gốc SERV (giữ/phục vụ): cùng họ với preserve (bảo tồn), conserve (giữ gìn), reservation (việc đặt chỗ).',
  },
  reservation: {
    primary: 'RE (lại) + SERV (giữ) + -ATION (danh từ) → việc giữ chỗ sẵn = sự đặt trước',
    alt: 'Gốc SERV (giữ): liên hệ reserve (đặt trước), preserve (bảo quản).',
  },
  available: {
    primary: 'A(D) (tới) + VAIL (có giá trị/hữu ích) + -ABLE (có thể) → có thể dùng được = sẵn có, rảnh',
    alt: 'Gốc VAL/VAIL (mạnh/giá trị): cùng họ với valid (hợp lệ), value (giá trị), prevail (chiếm ưu thế).',
  },
  approximately: {
    primary: 'AP (gần tới) + PROXIM (gần nhất) + -ATE + -LY (trạng từ) → ở mức sát gần = xấp xỉ, khoảng chừng',
    alt: 'Gốc PROXIM (gần): cùng họ với proximity (sự gần gũi), approximate (gần đúng).',
  },
  convenient: {
    primary: 'CON (cùng nhau) + VEN (đến) + -IENT (tính từ) → mọi thứ đến khớp với nhau = thuận tiện',
    alt: 'Gốc VEN/VENT (đến): cùng họ với event (sự kiện), venue (địa điểm), convention (hội nghị).',
  },
  executive: {
    primary: 'EX (ra hết) + SECUT (theo sát/thực hiện) + -IVE → người theo sát thực hiện kế hoạch = giám đốc điều hành',
    alt: 'Gốc SEQU/SECUT (theo sau): cùng họ với execute (thực thi), consecutive (liên tiếp), sequence (trình tự).',
  },
  department: {
    primary: 'DE (tách ra) + PART (phần) + -MENT (danh từ) → phần tách riêng trong công ty = phòng ban',
    alt: 'Gốc PART (phần): cùng họ với partial (một phần), participate (tham gia), depart (rời đi).',
  },
  inventory: {
    primary: 'IN (vào/tại) + VENT (tìm thấy, Latin invenire) + -ORY (nơi/danh sách) → danh sách hàng tìm thấy khi kiểm = hàng tồn kho',
    alt: 'Gốc VEN/VENT (đến): cùng họ với invent (phát minh = tìm ra), convention (hội nghị).',
  },
  merchandise: {
    primary: 'MERCH (buôn bán, Latin merx) + -ISE (danh từ) → đồ để buôn bán = hàng hóa',
    alt: 'Gốc MERC/MERCH (thương mại): cùng họ với merchant (thương nhân), commercial (thương mại).',
  },
  warranty: {
    primary: 'WARR/GUARD (bảo vệ, bảo đảm) + -ANTY (danh từ) → cam kết bảo vệ hàng hóa = giấy bảo hành',
    alt: 'Cùng gốc với guarantee (bảo đảm), guard (bảo vệ).',
  },
  compliance: {
    primary: 'COM (hoàn toàn) + PLI (đáp ứng/lấp đầy) + -ANCE (danh từ) → sự đáp ứng trọn vẹn quy định = sự tuân thủ',
    alt: 'Động từ comply (tuân thủ): nhớ cụm in compliance with (tuân theo).',
  },
  curriculum: {
    primary: 'CURR (chạy, tiến trình, Latin) + -ULUM (danh từ) → lộ trình học tập chạy xuyên suốt = chương trình học',
    alt: 'Gốc CURR/CURS (chạy): cùng họ với current (hiện tại/dòng chảy), recur (lặp lại), excursion (chuyến dã ngoại).',
  },
  personnel: {
    primary: 'PERSON (con người/cá nhân) + -NEL (tập thể) → toàn bộ đội ngũ con người = nhân sự',
    alt: 'Phân biệt personnel (nhân sự — nhấn âm 3) với personal (cá nhân — nhấn âm 1).',
  },
  committee: {
    primary: 'COM (cùng nhau) + MIT (giao phó/gửi) + -EE (người được giao) → nhóm người được giao việc = ủy ban',
    alt: 'Gốc MIT/MISS (gửi/giao): cùng họ với commit (cam kết), submit (nộp), transmit (truyền).',
  },
  document: {
    primary: 'DOC (dạy, làm chứng) + -MENT (danh từ) → vật ghi lại để chứng minh/hướng dẫn = tài liệu',
    alt: 'Gốc DOC (dạy/chứng cứ): cùng họ với doctor (tiến sĩ/bác sĩ), doctrine (học thuyết).',
  },
  strategy: {
    primary: 'STRAT (đội quân, Hy Lạp) + EG (dẫn dắt) + -Y → nghệ thuật dẫn dắt = chiến lược',
    alt: 'Cùng họ với strategic (mang tính chiến lược), strategist (nhà chiến lược).',
  },
  alternative: {
    primary: 'ALTER (cái khác) + -NAT + -IVE (tính/danh từ) → lựa chọn khác thay thế = giải pháp thay thế',
    alt: 'Gốc ALTER (khác): cùng họ với alter (thay đổi), alternate (xen kẽ).',
  },
  essential: {
    primary: 'ESS (bản chất, tồn tại, Latin esse) + -ENT + -IAL (tính từ) → thuộc phần cốt lõi = thiết yếu',
    alt: 'Cùng họ với essence (bản chất), essentially (về cơ bản).',
  },
  reliable: {
    primary: 'RE (lại) + LI (gắn bó, dựa vào) + -ABLE (có thể) → có thể dựa vào được = đáng tin cậy',
    alt: 'Từ động từ rely (tin cậy): cùng họ với reliance (sự phụ thuộc/tin tưởng), unreliable (kém tin cậy).',
  },
  efficient: {
    primary: 'EF/EX (ra hết) + FIC (làm) + -IENT (tính từ) → làm ra kết quả tối ưu = hiệu quả, năng suất',
    alt: 'Gốc FAC/FIC (làm): cùng họ với effective (có tác dụng), proficient (thành thạo), benefit (lợi ích).',
  },
  permanent: {
    primary: 'PER (xuyên suốt) + MAN (ở lại, Latin manere) + -ENT (tính từ) → ở lại xuyên suốt = lâu dài, vĩnh viễn',
    alt: 'Gốc MAN (ở lại): cùng họ với remain (vẫn còn lại), mansion (dinh thự để ở).',
  },
  temporary: {
    primary: 'TEMP (thời gian) + -OR + -ARY (tính từ) → chỉ kéo dài một thời gian = tạm thời',
    alt: 'Gốc TEMP (thời gian): cùng họ với contemporary (đương đại), tempo (nhịp độ).',
  },
  annual: {
    primary: 'ANN (năm, Latin annus) + -UAL (tính từ) → diễn ra theo năm = hằng năm',
    alt: 'Gốc ANN/ENN (năm): cùng họ với anniversary (kỷ niệm năm), biennial (2 năm một lần).',
  },
  quarterly: {
    primary: 'QUART (một phần tư) + -ER + -LY (tính/trạng từ) → theo 1/4 năm (3 tháng) = hằng quý',
    alt: 'Gốc QUART (4/phần tư): cùng họ với quarter (1/4), headquarters (trụ sở chính).',
  },
  revenue: {
    primary: 'RE (quay lại) + VEN (đến) + -UE (danh từ) → dòng tiền quay trở về = doanh thu',
    alt: 'Gốc VEN (đến): cùng họ với avenue (đại lộ), convene (triệu tập), intervene (can thiệp).',
  },
  expense: {
    primary: 'EX (ra ngoài) + PENS (cân/trả tiền) → tiền chi ra ngoài = chi phí',
    alt: 'Gốc PEND/PENS (treo/cân/chi): cùng họ với spend (tiêu tiền), compensate (đền bù), expensive (đắt).',
  },
  profit: {
    primary: 'PRO (tiến lên) + FIT/FIC (làm) → làm ra phần vượt hơn vốn = lợi nhuận',
    alt: 'Cùng họ với profitable (sinh lời), nonprofit (phi lợi nhuận).',
  },
  shipment: {
    primary: 'SHIP (chở/gửi hàng) + -MENT (danh từ) → việc gửi hàng / lô hàng',
    alt: 'Hậu tố -MENT tạo danh từ chỉ hành động/kết quả: cùng nhóm payment, equipment, arrangement.',
  },
  delivery: {
    primary: 'DE (ra khỏi) + LIVER (giải phóng/trao, Pháp) + -Y → việc trao tận tay = sự giao hàng',
    alt: 'Gốc LIBER/LIVER (tự do/giao): cùng họ với deliver (giao), liberty (tự do).',
  },
  vendor: {
    primary: 'VEND (bán) + -OR (người) → người bán hàng, nhà cung cấp',
    alt: 'Cùng họ với vending machine (máy bán hàng tự động).',
  },
  supplier: {
    primary: 'SUP/SUB (lên/vào dưới) + PLI (lấp đầy) + -ER (người) → người cung cấp đầy đủ = nhà cung ứng',
    alt: 'Gốc PLE/PLI (lấp đầy): cùng họ với supply (cung cấp), supplement (bổ sung).',
  },
  candidate: {
    primary: 'CANDID (trắng tinh, Latin candidus) + -ATE → xưa ứng viên mặc áo trắng = ứng cử viên',
    alt: 'Gốc CANDID (trắng/thẳng thắn): cùng họ với candid (thẳng thắn).',
  },
  applicant: {
    primary: 'AP (tới) + PLIC (gấp/đưa vào) + -ANT (người) → người nộp đơn xin = ứng viên',
    alt: 'Gốc PLIC/PLY (gấp/áp dụng): cùng họ với apply (nộp đơn), application (đơn xin), duplicate (nhân đôi).',
  },
  orientation: {
    primary: 'ORIENT (phương Đông/định hướng) + -ATION (danh từ) → buổi giúp định hướng công việc mới',
    alt: 'Gốc ORI (mọc lên/bắt đầu): cùng họ với origin (nguồn gốc), originate (bắt nguồn).',
  },
  promotion: {
    primary: 'PRO (về trước) + MOT (di chuyển) + -ION (danh từ) → đẩy tiến lên vị trí/doanh số cao hơn = thăng chức / khuyến mãi',
    alt: 'Gốc MOT/MOB (chuyển động): cùng họ với motivate (tạo động lực), remote (từ xa), emotion (cảm xúc).',
  },
  resignation: {
    primary: 'RE (lại/lùi) + SIGN (ký dấu) + -ATION (danh từ) → ký trả lại vị trí = sự từ chức',
    alt: 'Gốc SIGN (dấu/ký): cùng họ với resign (từ chức), assign (phân công), signature (chữ ký).',
  },
  retirement: {
    primary: 'RE (lùi lại) + TIRE (rút lui/kéo về) + -MENT (danh từ) → việc rút lui khỏi công việc = sự nghỉ hưu',
    alt: 'Động từ retire (nghỉ hưu) + hậu tố danh từ -MENT.',
  },
  benefit: {
    primary: 'BENE (tốt đẹp) + FAC/FIT (làm) → điều làm ra kết quả tốt = lợi ích, phúc lợi',
    alt: 'Gốc BENE (tốt): cùng họ với beneficial (có lợi), benevolent (nhân từ), benefactor (ân nhân).',
  },
  allowance: {
    primary: 'ALLOW (cho phép/cấp) + -ANCE (danh từ) → khoản được phép cấp thêm = phụ cấp, trợ cấp',
    alt: 'Hậu tố -ANCE tạo danh từ chỉ trạng thái/khoản cấp: cùng nhóm compliance, maintenance.',
  },
  procedure: {
    primary: 'PRO (tiến lên) + CED (đi) + -URE (danh từ) → cách đi từng bước = quy trình, thủ tục',
    alt: 'Gốc CED/CESS (đi): cùng họ với proceed (tiến hành), exceed (vượt quá), access (truy cập).',
  },
  regulation: {
    primary: 'REG (thước thẳng, cai quản) + -UL + -ATION (danh từ) → điều giữ đúng chuẩn mực = quy định',
    alt: 'Gốc REG/RECT (thẳng/đúng): cùng họ với regular (đều đặn), correct (chính xác), direct (trực tiếp).',
  },
  inspection: {
    primary: 'IN (vào bên trong) + SPECT (nhìn) + -ION (danh từ) → nhìn kỹ vào bên trong = sự kiểm tra, thanh tra',
    alt: 'Gốc SPEC/SPECT (nhìn): cùng họ với inspect, respect (kính trọng), perspective (góc nhìn), spectator (khán giả).',
  },
  inspect: {
    primary: 'IN (vào trong) + SPECT (nhìn) → nhìn kỹ từng chi tiết = kiểm tra, thanh tra',
    alt: 'Gốc SPECT (nhìn): cùng họ với expect (mong đợi), suspect (nghi ngờ), prospect (triển vọng).',
  },
  facility: {
    primary: 'FAC (làm, dễ làm) + -ILITY (danh từ) → nơi/phương tiện giúp làm việc dễ dàng = cơ sở vật chất',
    alt: 'Gốc FAC (làm): cùng họ với facilitate (tạo điều kiện dễ dàng), factory (nhà máy).',
  },
  equipment: {
    primary: 'EQUIP (trang bị) + -MENT (danh từ không đếm được) → toàn bộ trang thiết bị',
    alt: 'Lưu ý ngữ pháp TOEIC: equipment không thêm -s ở số nhiều.',
  },
  appliance: {
    primary: 'AP (vào) + PLI (dùng/áp dụng) + -ANCE (danh từ) → vật dụng áp dụng trong nhà = thiết bị gia dụng',
    alt: 'Gốc PLIC/PLY (gấp/dùng): liên hệ apply (áp dụng), application (ứng dụng).',
  },
  component: {
    primary: 'COM (cùng nhau) + PON (đặt) + -ENT → phần đặt ghép cùng nhau = linh kiện, thành phần',
    alt: 'Gốc PON/POS (đặt): cùng họ với compose (cấu thành), postpone (hoãn), deposit (đặt cọc).',
  },
  manufacture: {
    primary: 'MANU (bàn tay) + FACT (làm) + -URE → làm ra sản phẩm (ban đầu bằng tay) = sản xuất',
    alt: 'Gốc MAN (tay) + FACT (làm): cùng họ với manual (thủ công), factory (nhà máy), manipulate (thao túng).',
  },
  manufacturing: {
    primary: 'MANU (tay) + FACT (làm) + -URING → ngành/quá trình sản xuất hàng hóa',
    alt: 'Gốc MAN (tay) + FACT (làm): liên hệ manufacturer (nhà sản xuất), factory (nhà máy).',
  },
  construction: {
    primary: 'CON (cùng nhau) + STRUCT (xây dựng) + -ION (danh từ) → sự lắp ghép xây nên = sự thi công, xây dựng',
    alt: 'Gốc STRUCT (xây/cấu trúc): cùng họ với structure (cấu trúc), instruct (hướng dẫn), destruct (phá hủy).',
  },
  architect: {
    primary: 'ARCHI (trưởng, chính) + TECT (người xây/thợ) → người đứng đầu việc xây = kiến trúc sư',
    alt: 'Tiền tố ARCHI- (chính/đứng đầu): cùng họ với architecture (kiến trúc), archive (lưu trữ).',
  },
  installation: {
    primary: 'IN (vào) + STALL (chỗ đứng/giá đỡ) + -ATION (danh từ) → đặt vào đúng vị trí = sự lắp đặt',
    alt: 'Động từ install (lắp đặt): liên hệ stall (quầy/ngăn).',
  },
  subscription: {
    primary: 'SUB (bên dưới) + SCRIPT (viết) + -ION (danh từ) → ký tên bên dưới để đăng ký định kỳ = gói đăng ký',
    alt: 'Gốc SCRIB/SCRIPT (viết): cùng họ với describe (mô tả), prescribe (kê đơn), manuscript (bản thảo).',
  },
  membership: {
    primary: 'MEMBER (thành viên) + -SHIP (tư cách/trạng thái) → tư cách thành viên, thẻ hội viên',
    alt: 'Hậu tố -SHIP chỉ tư cách/mối quan hệ: cùng nhóm leadership, partnership, internship.',
  },
  cancellation: {
    primary: 'CANCEL (gạch chéo bỏ đi) + -ATION (danh từ) → việc gạch bỏ = sự hủy bỏ',
    alt: 'Từ gốc Latin cancelli (song sắt/nét gạch chéo).',
  },
  destination: {
    primary: 'DE (xuống/cố định) + STIN (đứng vững) + -ATION (danh từ) → nơi ấn định dừng lại = điểm đến',
    alt: 'Cùng gốc với destiny (định mệnh), destine (ấn định).',
  },
  departure: {
    primary: 'DE (tách ra) + PART (phần/rời) + -URE (danh từ) → sự tách rời đi = sự khởi hành',
    alt: 'Gốc PART (phần/chia): đối lập với arrival (sự đến nơi).',
  },
  arrival: {
    primary: 'AR/AD (tới) + RIV (bờ sông, Latin ripa) + -AL (danh từ) → cập tới bờ = sự đến nơi',
    alt: 'Đối lập trực tiếp với departure (khởi hành).',
  },
  passenger: {
    primary: 'PASS (đi qua) + -ENGER (người đi) → người đi trên chuyến xe/tàu/máy bay = hành khách',
    alt: 'Cùng gốc với passage (lối đi/đoạn văn), passport (hộ chiếu).',
  },
  exhibition: {
    primary: 'EX (ra ngoài) + HIBIT (giữ/đưa ra) + -ION (danh từ) → việc đưa đồ ra trưng bày = cuộc triển lãm',
    alt: 'Gốc HAB/HIBIT (giữ): cùng họ với exhibit (trưng bày), prohibit (cấm), inhibit (ngăn cản).',
  },
  clarify: {
    primary: 'CLAR (sáng tỏ, rõ ràng) + -IFY (làm cho) → làm cho sáng tỏ = làm rõ',
    alt: 'Gốc CLAR (rõ): cùng họ với clear (rõ ràng), declare (tuyên bố), clarity (sự minh bạch).',
  },
  verify: {
    primary: 'VER (thật, đúng) + -IFY (làm cho) → làm rõ tính xác thực = xác minh, kiểm chứng',
    alt: 'Gốc VER (sự thật): cùng họ với very (thực sự), verdict (phán quyết), verification (sự xác minh).',
  },
  distribute: {
    primary: 'DIS (tách ra khắp) + TRIBUT (trao/chia) → chia đều ra khắp nơi = phân phối',
    alt: 'Gốc TRIBUT (trao/đóng góp): cùng họ với contribute (đóng góp), attribute (quy cho).',
  },
  circulate: {
    primary: 'CIRCUL (vòng tròn nhỏ) + -ATE (động từ) → đi vòng quanh = lưu hành, truyền tay',
    alt: 'Gốc CIRC (tròn): cùng họ với circle (hình tròn), circular (thư thông báo/tròn), circumstance (hoàn cảnh).',
  },
  correspondence: {
    primary: 'COR (cùng) + RE (lại) + SPOND (đáp trả) + -ENCE → việc trao đổi đáp lại qua lại = thư từ trao đổi',
    alt: 'Gốc SPOND (đáp/hứa): cùng họ với respond (phản hồi), responsible (chịu trách nhiệm).',
  },
  inquiry: {
    primary: 'IN (vào) + QUIR (hỏi, tìm) + -Y → việc hỏi thăm thông tin = thắc mắc, câu hỏi',
    alt: 'Gốc QUIR/QUEST (hỏi): cùng họ với require (yêu cầu), acquire (đạt được), question (câu hỏi).',
  },
  complaint: {
    primary: 'COM (mạnh) + PLAIN (kêu than) + -T → lời kêu ca chính thức = lời phàn nàn, khiếu nại',
    alt: 'Động từ complain (phàn nàn), dạng danh từ thêm -t thành complaint.',
  },
  compensation: {
    primary: 'COM (cân bằng cùng) + PENS (cân/trả) + -ATION (danh từ) → trả cho cân lại phần thiệt = sự bồi thường, thù lao',
    alt: 'Gốc PEND/PENS (cân/trả): cùng họ với expense (chi phí), indispensable (không thể thiếu).',
  },
  affordable: {
    primary: 'AFFORD (đủ sức chi trả) + -ABLE (có thể) → có thể chi trả được = giá phải chăng',
    alt: 'Hậu tố -ABLE (có thể được): cùng nhóm reliable, available, feasible.',
  },
  substantial: {
    primary: 'SUB (bên dưới/nền) + STANT (đứng) + -IAL (tính từ) → có nền tảng vững dày = đáng kể, lớn lao',
    alt: 'Gốc STA/STANT (đứng): cùng họ với substance (chất/bản chất), constant (liên tục), instant (ngay lập tức).',
  },
  considerable: {
    primary: 'CONSIDER (xét đến) + -ABLE (đáng để) → lớn đến mức đáng cân nhắc = đáng kể',
    alt: 'Phân biệt considerable (đáng kể) với considerate (chu đáo, biết nghĩ cho người khác).',
  },
  sufficient: {
    primary: 'SUF/SUB (dưới/đầy lên) + FIC (làm) + -IENT (tính từ) → làm đủ đầy = đủ, đầy đủ',
    alt: 'Gốc FAC/FIC (làm): đối lập với insufficient (không đủ).',
  },
  adequate: {
    primary: 'AD (tới) + EQU (bằng ngang) + -ATE (tính từ) → đạt ngang mức cần = đầy đủ, đáp ứng',
    alt: 'Gốc EQU (bằng nhau): cùng họ với equal (bằng nhau), equation (phương trình), equivalent (tương đương).',
  },
  comprehensive: {
    primary: 'COM (tất cả) + PREHENS (nắm giữ) + -IVE (tính từ) → nắm trọn toàn bộ = toàn diện',
    alt: 'Gốc PREHEND/PREHENS (nắm bắt): cùng họ với comprehend (hiểu thấu), apprehend (bắt giữ/lo ngại).',
  },
  accurate: {
    primary: 'AC (tới) + CUR (chăm sóc cẩn thận) + -ATE (tính từ) → làm với sự chăm chút kỹ = chính xác',
    alt: 'Gốc CUR (chăm lo): cùng họ với cure (chữa trị), secure (an toàn), curious (tò mò).',
  },
  immediate: {
    primary: 'IM (không) + MEDI (ở giữa) + -ATE (tính từ) → không có khoảng cách ở giữa = ngay lập tức',
    alt: 'Gốc MEDI (giữa): cùng họ với medium (trung bình), mediate (hoà giải), intermediate (trung cấp).',
  },
  consecutive: {
    primary: 'CON (cùng nhau) + SECUT (theo sau) + -IVE (tính từ) → nối tiếp ngay sau nhau = liên tiếp',
    alt: 'Gốc SEQU/SECUT (theo): cùng họ với sequence (trình tự), subsequent (sau đó), execute (thực thi).',
  },
  simultaneous: {
    primary: 'SIMUL (cùng lúc, Latin) + -ANEOUS (tính từ) → xảy ra cùng một lúc = đồng thời',
    alt: 'Gốc SIMUL/SIMIL (cùng/giống): cùng họ với similar (giống), simulate (mô phỏng).',
  },
  anticipate: {
    primary: 'ANTI/ANTE (trước) + CIP (nắm bắt) + -ATE (động từ) → nắm trước sự việc = dự đoán, mong đợi',
    alt: 'Gốc CAP/CIP (nắm): cùng họ với participate (tham gia = nắm một phần), capture (bắt giữ).',
  },
  collaborate: {
    primary: 'COL (cùng nhau) + LABOR (lao động) + -ATE (động từ) → làm việc cùng nhau = hợp tác',
    alt: 'Gốc LABOR (làm việc): cùng họ với labor (lao động), elaborate (tỉ mỉ).',
  },
  coordinate: {
    primary: 'CO (cùng) + ORDIN (thứ tự/sắp xếp) + -ATE (động từ) → xếp cùng một trật tự = phối hợp, điều phối',
    alt: 'Gốc ORD/ORDIN (trật tự): cùng họ với order (thứ tự), ordinary (bình thường), subordinate (cấp dưới).',
  },
  evaluate: {
    primary: 'E/EX (ra) + VALU (giá trị) + -ATE (động từ) → rút ra giá trị thật = đánh giá',
    alt: 'Gốc VAL (giá trị): cùng họ với value (giá trị), valid (hợp lệ), valuable (quý giá).',
  },
  assess: {
    primary: 'AS/AD (bên cạnh) + SESS (ngồi) → ngồi bên xem xét kỹ = đánh giá, thẩm định',
    alt: 'Gốc SED/SESS (ngồi): cùng họ với session (phiên họp), possess (sở hữu), reside (cư trú).',
  },
  revise: {
    primary: 'RE (lại) + VIS (nhìn) → nhìn lại để sửa cho chuẩn = chỉnh sửa, ôn lại',
    alt: 'Gốc VIS (nhìn): cùng họ với vision, visit, supervise, invisible.',
  },
  modify: {
    primary: 'MOD (mức độ/khuôn mẫu) + -IFY (làm cho) → đổi khuôn mẫu chút = điều chỉnh, sửa đổi',
    alt: 'Gốc MOD (khuôn/mức): cùng họ với modern, moderate, accommodate.',
  },
  renew: {
    primary: 'RE (lại) + NEW (mới) → làm cho mới trở lại = gia hạn, đổi mới',
    alt: 'Tiền tố RE- (lại) rõ nghĩa nhất: renew a contract (gia hạn hợp đồng).',
  },
  extend: {
    primary: 'EX (ra ngoài) + TEND (kéo căng) → kéo dài ra thêm = gia hạn, mở rộng',
    alt: 'Gốc TEND/TENS (kéo căng): cùng họ với expand, attend, intend, tension.',
  },
  withdraw: {
    primary: 'WITH (lùi lại/khỏi) + DRAW (kéo) → kéo lùi ra lại = rút tiền, rút lui',
    alt: 'Nhớ nghĩa gốc: withdrawal (sự rút tiền / rút lui).',
  },
  acquire: {
    primary: 'AC/AD (tới) + QUIR (tìm kiếm) → tìm kiếm đến được = đạt được, mua lại (công ty)',
    alt: 'Gốc QUIR/QUEST (hỏi/tìm): cùng họ với require, inquire, acquisition.',
  },
  obtain: {
    primary: 'OB (hướng tới) + TAIN (giữ) → nắm giữ được trong tay = có được, đạt được',
    alt: 'Gốc TAIN/TEN (giữ): cùng họ với retain, maintain, contain, sustain.',
  },
  retrieve: {
    primary: 'RE (lại) + TRIEV (tìm thấy, Pháp trouver) → tìm lấy lại thứ đã cất/mất = lấy lại, truy xuất',
    alt: 'Tiền tố RE- (lại): thường dùng với dữ liệu (retrieve data) hoặc hành lý (retrieve luggage).',
  },
  retain: {
    primary: 'RE (lại) + TAIN (giữ) → giữ chặt lại không buông = giữ lại, duy trì (nhân sự/khách hàng)',
    alt: 'Gốc TAIN/TEN (giữ): cùng họ với retention (sự giữ chân), maintain (bảo trì).',
  },
  sustain: {
    primary: 'SUS/SUB (từ bên dưới) + TAIN (giữ) → nâng đỡ từ dưới lên = duy trì bền vững',
    alt: 'Cùng họ với sustainable (bền vững), sustainability (tính bền vững).',
  },
  enhance: {
    primary: 'EN (làm cho) + HANCE (cao hơn, gốc Pháp) → nâng cao lên = tăng cường, cải thiện',
    alt: 'Tiền tố EN-/EM- (làm cho): cùng nhóm enrich, enable, encourage.',
  },
  expand: {
    primary: 'EX (ra ngoài) + PAND (trải rộng) → trải rộng ra = mở rộng',
    alt: 'Gốc PAND/PANS (trải ra): cùng họ với expansion (sự mở rộng), expansive (rộng lớn).',
  },
  reduce: {
    primary: 'RE (lùi lại) + DUC (dẫn dắt) → dẫn tụt xuống = làm giảm',
    alt: 'Gốc DUC/DUCT (dẫn): cùng họ với produce (sản xuất), introduce (giới thiệu), deduct (khấu trừ).',
  },
  eliminate: {
    primary: 'E (ra ngoài) + LIMIN (ngưỡng cửa, Latin limen) + -ATE → đẩy ra khỏi ngưỡng cửa = loại bỏ',
    alt: 'Gốc LIMIN (ngưỡng/giới hạn): cùng họ với limit (giới hạn), preliminary (sơ bộ).',
  },
  resolve: {
    primary: 'RE (lại/triệt để) + SOLV (nới lỏng, tháo gỡ) → tháo gỡ nút thắt = giải quyết',
    alt: 'Gốc SOLV/SOLUT (tháo/giải): cùng họ với solve (giải), solution (giải pháp), dissolve (hoà tan).',
  },
  accomplish: {
    primary: 'AC (tới) + COM (đầy) + PLISH (lấp đầy) → làm đầy trọn vẹn = hoàn thành, đạt được',
    alt: 'Gốc PLE/PLI (đầy): cùng họ với complete, implement, compliment.',
  },
  contribute: {
    primary: 'CON (cùng nhau) + TRIBUT (trao/đóng) → cùng trao phần của mình = đóng góp',
    alt: 'Gốc TRIBUT (trao): cùng họ với distribute (phân phối), attribute (quy cho).',
  },
  participate: {
    primary: 'PART (phần) + CIP (lấy/nắm) + -ATE (động từ) → nắm lấy một phần = tham gia',
    alt: 'Gốc PART (phần) + CAP/CIP (nắm): cùng họ với participant (người tham gia), anticipate (dự đoán).',
  },
  attend: {
    primary: 'AT/AD (tới) + TEND (hướng/duỗi tới) → hướng sự chú ý tới = tham dự, chú ý',
    alt: 'Gốc TEND (kéo/hướng): cùng họ với attention, extend, intend, pretend.',
  },
  allocate: {
    primary: 'AL/AD (tới) + LOC (vị trí, nơi chốn) + -ATE (động từ) → xếp đúng chỗ = phân bổ (ngân sách/tài nguyên)',
    alt: 'Gốc LOC (nơi): cùng họ với location (vị trí), local (địa phương), relocate (chuyển chỗ).',
  },
  relocate: {
    primary: 'RE (lại) + LOC (địa điểm) + -ATE (động từ) → đặt sang địa điểm mới = di dời, chuyển chỗ',
    alt: 'Gốc LOC (nơi): liên hệ allocate (phân bổ), location (vị trí).',
  },
  dedicate: {
    primary: 'DE (ra/xuống) + DIC (nói/dành riêng) + -ATE (động từ) → tuyên bố dành riêng = cống hiến, dành trọn',
    alt: 'Gốc DIC/DICT (nói/chỉ): cùng họ với predict, indicate, dictate.',
  },
  commute: {
    primary: 'COM (cùng) + MUT (thay đổi qua lại) → đi lại thay đổi giữa nhà và cơ quan = đi lại đi làm',
    alt: 'Gốc MUT (đổi): cùng họ với mutual (lẫn nhau), commute (đi lại), mutation (đột biến).',
  },
  initiative: {
    primary: 'INIT (bắt đầu, đi vào) + -ATIVE (danh/tính từ) → bước mở đầu chủ động = sáng kiến, tính chủ động',
    alt: 'Gốc INIT/IT (đi vào): cùng họ với initial (ban đầu), initiate (khởi xướng).',
  },
  objective: {
    primary: 'OB (trước mặt) + JECT (ném/đặt) + -IVE → đích đặt trước mắt = mục tiêu / khách quan',
    alt: 'Gốc JECT (ném): cùng họ với project (dự án), reject (từ chối), subject (chủ đề), inject (tiêm).',
  },
  obligation: {
    primary: 'OB (về phía) + LIG (trói buộc) + -ATION (danh từ) → sự ràng buộc phải làm = nghĩa vụ',
    alt: 'Gốc LIG (buộc/nối): cùng họ với ligament (dây chằng), oblige (bắt buộc/giúp đỡ).',
  },
  responsibility: {
    primary: 'RE (lại) + SPOND (đáp trả) + -IBLE + -ITY → khả năng đứng ra đáp lời = trách nhiệm',
    alt: 'Gốc SPOND (đáp): cùng họ với respond (phản hồi), correspondence (thư tín).',
  },
  permission: {
    primary: 'PER (xuyên qua) + MISS (gửi/để) + -ION (danh từ) → để đi qua = sự cho phép',
    alt: 'Gốc MIT/MISS (gửi/thả): cùng họ với permit (cho phép), submit (nộp), dismiss (sa thải).',
  },
  certificate: {
    primary: 'CERT (chắc chắn) + -FIC (làm cho) + -ATE (danh từ) → giấy làm chắc sự thật = giấy chứng nhận',
    alt: 'Gốc CERT (chắc chắn): cùng họ với certain (chắc chắn), certify (chứng nhận).',
  },
  credential: {
    primary: 'CRED (tin tưởng) + -ENT + -IAL (danh từ) → giấy tờ tạo niềm tin = bằng cấp, giấy uỷ nhiệm',
    alt: 'Gốc CRED (tin): cùng họ với credit (tín dụng), credible (đáng tin), incredible (khó tin).',
  },
  expertise: {
    primary: 'EX (qua) + PERT (thử nghiệm/từng trải) + -ISE (danh từ) → sự am hiểu từ thực chiến = chuyên môn sâu',
    alt: 'Cùng gốc với expert (chuyên gia), experience (kinh nghiệm), experiment (thí nghiệm).',
  },
  proficiency: {
    primary: 'PRO (về trước) + FIC (làm) + -ENCY (danh từ) → làm tiến lên vượt trội = sự thành thạo',
    alt: 'Gốc FAC/FIC (làm): cùng họ với efficient (hiệu quả), sufficient (đầy đủ).',
  },
  pending: {
    primary: 'PEND (treo lơ lửng) + -ING (tính từ) → còn treo chưa xử lý xong = đang chờ duyệt',
    alt: 'Gốc PEND (treo): cùng họ với depend (phụ thuộc), suspend (tạm đình chỉ), pending (chờ giải quyết).',
  },
  overdue: {
    primary: 'OVER (vượt quá) + DUE (đến hạn) → vượt quá ngày đến hạn = quá hạn',
    alt: 'Tiền tố OVER- (vượt quá): cùng nhóm overestimate (đánh giá quá cao), overtime (tăng ca).',
  },
  unanimous: {
    primary: 'UNI (một) + ANIM (tâm trí/linh hồn) + -OUS (tính từ) → cùng chung một tâm trí = nhất trí hoàn toàn',
    alt: 'Gốc UNI (một) + ANIM (tinh thần): cùng họ với unique, unify, animated.',
  },
  unprecedented: {
    primary: 'UN (không) + PRE (trước) + CED (đi) + -ENT + -ED → chưa từng có tiền lệ đi trước = chưa từng thấy',
    alt: 'Gốc CED (đi): cùng họ với precede (đi trước), proceed (tiếp tục), precedent (tiền lệ).',
  },
  prohibitive: {
    primary: 'PRO (trước/ngăn) + HIBIT (giữ) + -IVE (tính từ) → giữ lại khiến không mua nổi = quá đắt đỏ, mang tính cấm đoán',
    alt: 'Gốc HAB/HIBIT (giữ): cùng họ với prohibit (cấm), exhibit (trưng bày).',
  },
  vulnerable: {
    primary: 'VULN (vết thương, Latin vulnus) + -ER + -ABLE (có thể) → dễ bị tổn thương = dễ bị ảnh hưởng',
    alt: 'Tiền tố phủ định đối lập: invulnerable (bất khả xâm phạm).',
  },
  versatile: {
    primary: 'VERS (xoay chuyển) + -ATILE (dễ) → dễ xoay chuyển nhiều vai trò = đa năng, linh hoạt',
    alt: 'Gốc VERT/VERS (quay/đổi): cùng họ với convert (chuyển đổi), reverse (đảo ngược), version (phiên bản).',
  },
  stringent: {
    primary: 'STRING (siết chặt, buộc căng) + -ENT (tính từ) → siết rất chặt = nghiêm ngặt, khắt khe',
    alt: 'Gốc STRING/STRICT (siết): cùng họ với strict (nghiêm), restrict (hạn chế).',
  },
  obsolete: {
    primary: 'OB (mất đi) + SOL (dùng quen) + -ETE → không còn được dùng quen nữa = lỗi thời',
    alt: 'Thường đi với technology / equipment / system.',
  },
  durable: {
    primary: 'DUR (cứng, kéo dài) + -ABLE (có thể) → kéo dài được lâu = bền bỉ',
    alt: 'Gốc DUR (kéo dài): cùng họ với duration (thời lượng), endure (chịu đựng), during (trong suốt).',
  },
  fragile: {
    primary: 'FRAG (vỡ, gãy) + -ILE (dễ bị) → dễ vỡ, mỏng manh',
    alt: 'Gốc FRAG/FRACT (vỡ): cùng họ với fragment (mảnh vỡ), fracture (gãy).',
  },
  spacious: {
    primary: 'SPAC (không gian) + -IOUS (nhiều, đầy) → nhiều không gian = rộng rãi',
    alt: 'Hậu tố -OUS/-IOUS (đầy/nhiều): nhớ gốc space (không gian).',
  },
  prestigious: {
    primary: 'PRESTIG (uy tín/gây ấn tượng lớn) + -IOUS (tính từ) → có tiếng tăm lớn = danh giá, uy tín',
    alt: 'Từ danh từ prestige (uy tín) + hậu tố -IOUS.',
  },
  reputable: {
    primary: 'RE (lại) + PUT (suy nghĩ/đánh giá) + -ABLE → được đánh giá tốt rộng rãi = có uy tín',
    alt: 'Cùng gốc với reputation (danh tiếng), dispute (tranh cãi).',
  },
  subsequent: {
    primary: 'SUB (bên dưới/sau) + SEQU (theo sau) + -ENT (tính từ) → theo ngay phía sau = tiếp theo, sau đó',
    alt: 'Gốc SEQU (theo): cùng họ với sequence (trình tự), consequence (hậu quả).',
  },
  preliminary: {
    primary: 'PRE (trước) + LIMIN (ngưỡng cửa) + -ARY → bước đứng trước ngưỡng chính = sơ bộ, ban đầu',
    alt: 'Gốc LIMIN (ngưỡng): cùng họ với eliminate (đẩy ra khỏi ngưỡng = loại bỏ).',
  },
  cumulative: {
    primary: 'CUMUL (đống, tích tụ) + -AT + -IVE (tính từ) → gom dồn lên từng lớp = tích lũy, cộng dồn',
    alt: 'Cùng họ với accumulate (tích tụ dần).',
  },
  // Heteronyms
  record: {
    primary: 'RE (lại) + CORD (trái tim/trí nhớ, Latin cor) → khắc ghi lại vào trí nhớ = ghi lại / bản ghi',
    alt: 'Gốc CORD (tim): cùng họ với accord (đồng lòng), concord (hòa hợp). Nhớ trọng âm: n. /ˈrek.ɚd/, v. /rɪˈkɔːrd/.',
  },
  present: {
    primary: 'PRAE (trước) + ESSE/-SENS (tồn tại, Latin praesens) → có mặt ngay trước mắt = hiện diện / trình bày / món quà',
    alt: 'Khác gốc với sentire (cảm nhận)! Cùng họ với presence (sự hiện diện), represent (đại diện). Trọng âm: n./adj. /ˈprez.ənt/, v. /prɪˈzent/.',
  },
  project: {
    primary: 'PRO (về phía trước) + JECT (ném/đưa) → đưa ý tưởng ra phía trước = dự án / dự phóng',
    alt: 'Gốc JECT (ném): cùng họ với reject, inject, object. Trọng âm: n. /ˈprɑː.dʒekt/, v. /prəˈdʒekt/.',
  },
  conduct: {
    primary: 'CON (cùng nhau) + DUCT (dẫn dắt) → dẫn dắt, thực hiện = tiến hành / hành vi',
    alt: 'Gốc DUC/DUCT (dẫn): cùng họ với reduce, produce, instruct. Trọng âm: n. /ˈkɑːn.dʌkt/, v. /kənˈdʌkt/.',
  },
  contract: {
    primary: 'CON (cùng nhau) + TRACT (kéo) → kéo hai bên lại ràng buộc = hợp đồng / co lại',
    alt: 'Gốc TRACT (kéo): cùng họ với attract (thu hút), extract (chiết xuất), distract (gây xao nhãng).',
  },
  permit: {
    primary: 'PER (xuyên qua) + MIT (gửi/để) → cho đi xuyên qua = cho phép / giấy phép',
    alt: 'Gốc MIT/MISS (gửi): cùng họ với submit, permission, transmit.',
  },
  increase: {
    primary: 'IN (vào/thêm) + CREAS (lớn lên) → lớn thêm lên = tăng lên',
    alt: 'Gốc CRESC/CREAS (mọc/lớn): đối lập decrease (giảm xuống).',
  },
  decrease: {
    primary: 'DE (xuống) + CREAS (lớn lên) → nhỏ dần xuống = giảm xuống',
    alt: 'Tiền tố DE- (đi xuống) + gốc CREAS (tăng): đối lập increase.',
  },
  export: {
    primary: 'EX (ra ngoài) + PORT (mang/chở) → chở hàng ra nước ngoài = xuất khẩu',
    alt: 'Gốc PORT (mang/cảng): đối lập import (nhập khẩu), cùng họ với transport, portable.',
  },
  import: {
    primary: 'IM (vào trong) + PORT (mang/chở) → chở hàng vào trong nước = nhập khẩu',
    alt: 'Gốc PORT (mang/cảng): cùng họ với export, transport, support, report.',
  },
  object: {
    primary: 'OB (chống lại/trước mặt) + JECT (ném) → vật trước mặt / phản đối',
    alt: 'Gốc JECT (ném): cùng họ với objective, project, reject.',
  },
  refund: {
    primary: 'RE (lại) + FUND (đổ/nền tiền) → trả lại tiền = hoàn tiền',
    alt: 'Gốc FUND (đổ/nguồn tiền): cùng họ với fund (quỹ), funding (nguồn vốn).',
  },
  survey: {
    primary: 'SUR (trên) + VEY (nhìn, Pháp voir) → nhìn bao quát từ trên = khảo sát',
    alt: 'Cùng gốc nhìn với view, review, preview.',
  },
  produce: {
    primary: 'PRO (về phía trước) + DUC (dẫn dắt, Latin ducere) → dẫn đưa thành phẩm ra = sản xuất / nông sản',
    alt: 'Gốc DUC/DUCT (dẫn): cùng họ với product, productive, reduce. Trọng âm: n. /ˈproʊ.duːs/, v. /prəˈduːs/.',
  },
  conflict: {
    primary: 'CON (cùng) + FLICT (đánh va) → va đập vào nhau = xung đột, mâu thuẫn',
    alt: 'Gốc FLICT (đánh): cùng họ với inflict (gây ra thương tích/thiệt hại).',
  },
  progress: {
    primary: 'PRO (về trước) + GRESS (bước đi) → bước tiến về phía trước = tiến bộ, tiến độ',
    alt: 'Gốc GRAD/GRESS (bước): cùng họ với regress (thoái lui), graduate (tốt nghiệp).',
  },
  discount: {
    primary: 'DIS (trừ đi) + COUNT (tính đếm) → tính bớt ra khỏi giá gốc = giảm giá',
    alt: 'Tiền tố DIS- (bớt/tách) + count (đếm tiền).',
  },
  transfer: {
    primary: 'TRANS (qua bên kia) + FER (mang/chuyển) → mang sang nơi khác = chuyển giao, điều chuyển',
    alt: 'Gốc FER (mang): cùng họ với conference, prefer, refer, offer.',
  },
  reject: {
    primary: 'RE (lùi lại) + JECT (ném) → ném trả lại = từ chối',
    alt: 'Gốc JECT (ném): đối lập với accept (chấp nhận).',
  },
  insert: {
    primary: 'IN (vào trong) + SERT (nối/ghép) → ghép vào trong = chèn vào',
    alt: 'Gốc SERT (nối): cùng họ với assert (khẳng định), desert (bỏ đi).',
  },
  separate: {
    primary: 'SE (tách rời) + PAR (sắp đặt/cặp) + -ATE → tách riêng ra = tách biệt',
    alt: 'Trọng âm giống nhau nhưng đuôi khác: adj. /-ət/, v. /-eɪt/.',
  },
  duplicate: {
    primary: 'DU (hai) + PLIC (gấp) + -ATE → gấp làm hai giống hệt = bản sao, nhân đôi',
    alt: 'Gốc DU (hai) + PLIC (gấp): cùng họ với complicate, explicit, dual.',
  },
  deadline: {
    primary: 'DEAD (chết/cứng) + LINE (đường ranh giới) → vạch ranh giới cuối cùng không được vượt = hạn chót',
    alt: 'Từ ghép dễ hình dung: meet a deadline (kịp hạn), miss a deadline (trễ hạn).',
  },
  feedback: {
    primary: 'FEED (đưa vào) + BACK (quay ngược lại) → thông tin đưa quay lại để cải thiện = phản hồi',
    alt: 'Từ ghép trực quan: give/receive feedback.',
  },
  breakthrough: {
    primary: 'BREAK (phá vỡ) + THROUGH (xuyên qua) → phá xuyên qua rào cản = bước đột phá',
    alt: 'Từ ghép thường gặp trong Reading Part 7 (tin công nghệ, nghiên cứu).',
  },
  headquarters: {
    primary: 'HEAD (đầu não) + QUARTERS (khu làm việc) → khu làm việc đầu não = trụ sở chính',
    alt: 'Lưu ý: headquarters luôn giữ chữ -s kể cả khi nói 1 trụ sở.',
  },
  turnover: {
    primary: 'TURN (xoay vòng) + OVER (qua lại) → vòng quay doanh thu / vòng thay nhân sự',
    alt: 'Hay gặp: staff turnover (tỷ lệ nghỉ/thay nhân sự), annual turnover (doanh thu năm).',
  },
  streamline: {
    primary: 'STREAM (dòng chảy) + LINE (đường) → thiết kế mượt như dòng chảy = tinh gọn quy trình',
    alt: 'Rất hay gặp trong bài đọc tái cơ cấu / tối ưu vận hành TOEIC.',
  },
  outperform: {
    primary: 'OUT (vượt hơn) + PERFORM (thể hiện) → thể hiện vượt hơn đối thủ = làm tốt hơn',
    alt: 'Tiền tố OUT- (vượt): cùng nhóm outdo (vượt qua), outlast (bền hơn).',
  },
  underestimate: {
    primary: 'UNDER (dưới mức) + ESTIMATE (ước tính) → ước tính thấp hơn thực tế = đánh giá thấp',
    alt: 'Đối lập: overestimate (đánh giá quá cao).',
  },
  oversee: {
    primary: 'OVER (từ trên) + SEE (nhìn) → nhìn bao quát từ trên = giám sát, phụ trách',
    alt: 'Đồng nghĩa chuẩn TOEIC của supervise.',
  },
  background: {
    primary: 'BACK (phía sau) + GROUND (nền) → phần nền phía sau = nền tảng, lý lịch kinh nghiệm',
    alt: 'Hay gặp: educational background (trình độ học vấn).',
  },
  drawback: {
    primary: 'DRAW (kéo) + BACK (ngược lại) → thứ kéo dự án thụt lại = nhược điểm, mặt hạn chế',
    alt: 'Đồng nghĩa với disadvantage / shortcoming.',
  },
  shortcoming: {
    primary: 'SHORT (thiếu/ngắn) + COMING (đạt tới) → chưa đạt tới mức cần = thiếu sót, khuyết điểm',
    alt: 'Đồng nghĩa với flaw, drawback, limitation.',
  },
  // === Expanded TOEIC adjectives, verbs & negation families ===
  impartial: {
    primary: 'IM (không) + PART (một phần/thiên về một bên) + -IAL (tính từ) → không nghiêng về bên nào = công bằng, không thiên vị',
    alt: 'Gốc PART (phần/phe): đối lập với partial (thiên vị/một phần), cùng họ với unbiased, objective.',
  },
  impartially: {
    primary: 'IM (không) + PART (thiên về một bên) + -IAL + -LY (trạng từ) → một cách công bằng, khách quan',
    alt: 'Từ gốc impartial (công bằng, không thiên vị) + hậu tố trạng từ -LY.',
  },
  impartiality: {
    primary: 'IM (không) + PART (thiên về một bên) + -IAL + -ITY (danh từ) → sự công bằng, không thiên vị',
    alt: 'Gốc PART (phần/phe): đối lập với partiality (sự thiên vị), bias (thành kiến).',
  },
  partial: {
    primary: 'PART (một phần/một phe) + -IAL (tính từ) → chỉ một phần / nghiêng về một bên = một phần, thiên vị',
    alt: 'Đối lập với impartial (công bằng, không thiên vị) và complete (hoàn toàn).',
  },
  unbiased: {
    primary: 'UN (không) + BIAS (thành kiến/nghiêng lệch) + -ED → không có định kiến = khách quan, công bằng',
    alt: 'Đồng nghĩa TOEIC chuẩn với impartial và objective.',
  },
  transparent: {
    primary: 'TRANS (xuyên qua) + PAR (xuất hiện, hiện ra) + -ENT → nhìn xuyên qua được = trong suốt, minh bạch',
    alt: 'Gốc PAR (xuất hiện): cùng họ với appear (xuất hiện), apparent (rõ ràng), transparency (tính minh bạch).',
  },
  confidential: {
    primary: 'CON (cùng/hoàn toàn) + FID (tin tưởng) + -ENT + -IAL → chỉ chia sẻ khi tin tưởng hoàn toàn = bảo mật, tuyệt mật',
    alt: 'Gốc FID (tin): cùng họ với confidence (sự tự tin), confide (tâm sự bí mật).',
  },
  indispensable: {
    primary: 'IN (không) + DIS (tách/bỏ) + PENS (cân/chi trả) + -ABLE → không thể gạt bỏ ra ngoài = không thể thiếu',
    alt: 'Từ gốc dispense (phân phát/bỏ qua): nhớ nghĩa bóng là thiết yếu, bắt buộc phải có.',
  },
  inevitable: {
    primary: 'IN (không) + E (ra khỏi) + VIT (tránh né) + -ABLE → không thể né ra ngoài được = tất yếu, khó tránh khỏi',
    alt: 'Gốc VIT (tránh): cùng họ với evitable (có thể tránh được).',
  },
  invaluable: {
    primary: 'IN (không thể) + VALU (định giá) + -ABLE → quý đến mức không thể định giá = vô giá',
    alt: 'Cẩn thận bẫy TOEIC: invaluable = vô giá (rất quý), KHÔNG phải vô dụng (worthless).',
  },
  irreplaceable: {
    primary: 'IR (không) + RE (lại) + PLACE (đặt chỗ) + -ABLE → không thể đặt thứ khác thế chỗ = không thể thay thế',
    alt: 'Tiền tố phủ định IR- đứng trước chữ R: cùng nhóm irregular, irrelevant, irresponsible.',
  },
  irregular: {
    primary: 'IR (không) + REGULAR (đều đặn/theo quy luật) → không đều đặn, bất thường',
    alt: 'Tiền tố IR- (không) đứng trước chữ R: cùng họ với irrelevant, irresponsible.',
  },
  irrelevant: {
    primary: 'IR (không) + RELEVANT (liên quan) → không liên quan, lạc đề',
    alt: 'Tiền tố IR- (không) đứng trước chữ R.',
  },
  inconvenient: {
    primary: 'IN (không) + CONVENIENT (thuận tiện) → gây bất tiện',
    alt: 'Gốc VEN (đến): mọi thứ không đến khớp với nhau = bất tiện.',
  },
  inadequate: {
    primary: 'IN (không) + ADEQUATE (đủ đáp ứng) → không đủ, chưa đạt yêu cầu',
    alt: 'Gốc EQU (bằng ngang): chưa đạt ngang mức cần thiết.',
  },
  inappropriate: {
    primary: 'IN (không) + APPROPRIATE (phù hợp) → không phù hợp, không thích đáng',
    alt: 'Tiền tố IN- (không) phủ định trực tiếp tính từ gốc.',
  },
  insufficient: {
    primary: 'IN (không) + SUFFICIENT (đầy đủ) → không đủ, thiếu hụt',
    alt: 'Gốc FIC (làm): làm chưa đủ mức cần.',
  },
  insignificant: {
    primary: 'IN (không) + SIGNIFICANT (đáng kể) → không đáng kể, nhỏ nhặt',
    alt: 'Gốc SIGN (dấu hiệu): không tạo dấu ấn lớn.',
  },
  intangible: {
    primary: 'IN (không) + TANG (chạm vào) + -IBLE → không thể chạm tay vào = vô hình',
    alt: 'Gốc TANG/TACT (chạm): đối lập với tangible (hữu hình), cùng họ với contact, tactile.',
  },
  tangible: {
    primary: 'TANG (chạm vào) + -IBLE (có thể) → có thể chạm nắm được = hữu hình, cụ thể',
    alt: 'Gốc TANG/TACT (chạm): đối lập với intangible (vô hình).',
  },
  disclose: {
    primary: 'DIS (mở ra/bỏ đi) + CLOSE (đóng) → mở thứ đang đóng kín = tiết lộ, công bố',
    alt: 'Đối lập với enclose (đính kèm/bao quanh). Danh từ: disclosure (sự tiết lộ).',
  },
  dismiss: {
    primary: 'DIS (tách đi) + MISS (gửi/thả) → cho đi khỏi chỗ = sa thải, bác bỏ, giải tán',
    alt: 'Gốc MIT/MISS (gửi): cùng họ với submit (nộp), transmit (truyền đi), permission (cho phép).',
  },
  disrupt: {
    primary: 'DIS (tách rời) + RUPT (phá vỡ) → làm đứt gãy mạch đang chạy = làm gián đoạn',
    alt: 'Gốc RUPT (vỡ): cùng họ với interrupt (ngắt lời), corrupt (tham nhũng/hỏng), bankrupt (phá sản).',
  },
  dispute: {
    primary: 'DIS (khác nhau) + PUT (suy nghĩ/tính toán) → nghĩ trái ngược nhau = tranh chấp, tranh cãi',
    alt: 'Gốc PUT (nghĩ/đánh giá): cùng họ với reputation (danh tiếng), compute (tính toán).',
  },
  distinguish: {
    primary: 'DI(S) (tách riêng) + STINGU (đánh dấu/chấm) → tách rõ dấu khác nhau = phân biệt',
    alt: 'Cùng họ với distinct (riêng biệt), distinctive (đặc trưng), distinguished (xuất sắc).',
  },
  endorse: {
    primary: 'EN (lên trên) + DORS (lưng, Latin dorsum) → xưa ký xác nhận sau lưng tờ séc = xác nhận, ủng hộ',
    alt: 'Danh từ: endorsement (sự chứng thực/ủng hộ thương hiệu).',
  },
  enforce: {
    primary: 'EN (làm cho) + FORCE (sức mạnh/lực) → dùng sức buộc thực hiện = thực thi, áp dụng luật',
    alt: 'Tiền tố EN- (làm cho): cùng nhóm ensure (đảm bảo), enable (cho phép).',
  },
  ensure: {
    primary: 'EN (làm cho) + SURE (chắc chắn) → làm cho chắc chắn xảy ra = đảm bảo',
    alt: 'Phân biệt nhanh: ensure (đảm bảo), insure (mua bảo hiểm), assure (trấn an ai).',
  },
  entitle: {
    primary: 'EN (trao) + TITLE (quyền/danh hiệu) → trao quyền chính thức = cho phép, có quyền',
    alt: 'Cụm hay gặp trong Part 5: be entitled to + N/V (được hưởng quyền).',
  },
  exceed: {
    primary: 'EX (ra ngoài) + CEED (đi) → đi vượt ra ngoài giới hạn = vượt quá',
    alt: 'Gốc CED/CEED (đi): cùng họ với proceed (tiến hành), precede (đi trước), excessive (quá mức).',
  },
  exclusive: {
    primary: 'EX (ra ngoài) + CLUS (đóng lại) + -IVE → đóng cửa không cho phần khác vào = độc quyền, dành riêng',
    alt: 'Gốc CLUD/CLUS (đóng): đối lập với inclusive (bao gồm cả).',
  },
  exempt: {
    primary: 'EX (ra ngoài) + EMPT (lấy/mua ra) → được lấy ra khỏi nghĩa vụ = được miễn trừ',
    alt: 'Cụm quen thuộc TOEIC: be exempt from (được miễn khỏi thuế/phí).',
  },
  explicit: {
    primary: 'EX (ra ngoài) + PLIC (gấp/mở) + -IT → mở trải rõ ra ngoài = rõ ràng, tường minh',
    alt: 'Gốc PLIC (gấp): đối lập trực tiếp với implicit (ngầm hiểu).',
  },
  implicit: {
    primary: 'IM (vào trong) + PLIC (gấp) + -IT → gấp kín bên trong = ngầm hiểu, hàm ý',
    alt: 'Gốc PLIC (gấp): đối lập với explicit (nói rõ ràng).',
  },
  facilitate: {
    primary: 'FAC (làm, dễ làm) + -IL + -ITATE → làm cho dễ dàng hơn = tạo điều kiện thuận lợi',
    alt: 'Cùng gốc với facility (cơ sở vật chất), facile (dễ dàng).',
  },
  fluctuate: {
    primary: 'FLUCT (dòng sóng, Latin fluctus) + -ATE → lên xuống như sóng = biến động, dao động',
    alt: 'Gốc FLU/FLUCT (chảy/sóng): cùng họ với fluent (trôi chảy), fluid (lỏng).',
  },
  incorporate: {
    primary: 'IN (vào trong) + CORPOR (cơ thể/khối) + -ATE → gom vào chung một khối = tích hợp, hợp nhất',
    alt: 'Gốc CORP (thân/tổ chức): cùng họ với corporation (tập đoàn), corporate (thuộc doanh nghiệp).',
  },
  indicate: {
    primary: 'IN (chỉ vào) + DIC (nói/tỏ) + -ATE → chỉ ra cho biết = chỉ thị, cho thấy',
    alt: 'Gốc DIC/DICT (nói/chỉ): cùng họ với predict (dự đoán), dedicate (cống hiến).',
  },
  infer: {
    primary: 'IN (vào trong) + FER (mang) → mang ý nghĩa ẩn bên trong ra hiểu = suy luận',
    alt: 'Gốc FER (mang): đối chiếu với imply (người nói ngụ ý), infer (người nghe suy ra).',
  },
  infrastructure: {
    primary: 'INFRA (bên dưới) + STRUCT (xây dựng) + -URE → phần xây dựng nền bên dưới = cơ sở hạ tầng',
    alt: 'Gốc STRUCT (xây): cùng họ với construct (xây dựng), structure (cấu trúc).',
  },
  integrate: {
    primary: 'INTEGER (nguyên vẹn, đủ đầy) + -ATE → gắn kết thành một thể nguyên vẹn = tích hợp, hòa nhập',
    alt: 'Cùng gốc với integrity (tính chính trực/toàn vẹn), integral (không thể thiếu).',
  },
  integrity: {
    primary: 'INTEGER (nguyên vẹn) + -ITY (danh từ) → giữ nguyên phẩm chất không sứt mẻ = tính chính trực, toàn vẹn',
    alt: 'Cùng gốc với integrate (tích hợp).',
  },
  interact: {
    primary: 'INTER (lẫn nhau) + ACT (hành động) → tác động qua lại lẫn nhau = tương tác',
    alt: 'Tiền tố INTER- (giữa/lẫn nhau): cùng nhóm international, intervene, interview.',
  },
  interrupt: {
    primary: 'INTER (ở giữa) + RUPT (phá vỡ) → xen ngang phá vỡ mạch = làm gián đoạn, ngắt lời',
    alt: 'Gốc RUPT (vỡ): cùng họ với disrupt (phá rối), bankrupt (phá sản).',
  },
  intervene: {
    primary: 'INTER (ở giữa) + VEN (đến) → bước vào giữa để xử lý = can thiệp',
    alt: 'Gốc VEN (đến): cùng họ với convenient (thuận tiện), prevent (ngăn chặn).',
  },
  invalid: {
    primary: 'IN (không) + VAL (có giá trị/hiệu lực) + -ID → không còn giá trị = không hợp lệ',
    alt: 'Gốc VAL (giá trị): đối lập với valid (hợp lệ), cùng họ với evaluate (đánh giá).',
  },
  negligible: {
    primary: 'NEG (không) + LIG (chọn/để ý) + -IBLE → nhỏ đến mức không đáng để ý = không đáng kể',
    alt: 'Cùng gốc với neglect (bỏ bê), eligible (đủ điều kiện chọn).',
  },
  overlook: {
    primary: 'OVER (lướt qua trên) + LOOK (nhìn) → nhìn lướt qua nên sót = bỏ sót / nhìn ra cảnh',
    alt: 'Nhớ 2 nghĩa phổ biến: overlook a mistake (bỏ sót lỗi) và overlook the ocean (nhìn ra biển).',
  },
  overcome: {
    primary: 'OVER (vượt lên trên) + COME (đến) → bước vượt lên trên khó khăn = vượt qua',
    alt: 'Tiền tố OVER- (vượt): cùng nhóm overcome, overtake, outperform.',
  },
  persistent: {
    primary: 'PER (xuyên suốt) + SIST (đứng vững) + -ENT → đứng vững suốt không bỏ cuộc = kiên trì, dai dẳng',
    alt: 'Gốc SIST (đứng): cùng họ với assist (hỗ trợ), consist (gồm có), resist (chống lại).',
  },
  perspective: {
    primary: 'PER (xuyên qua) + SPECT (nhìn) + -IVE → cách nhìn xuyên qua vấn đề = góc nhìn, quan điểm',
    alt: 'Gốc SPECT (nhìn): cùng họ với inspect (kiểm tra), respect (tôn trọng), spectator (khán giả).',
  },
  precaution: {
    primary: 'PRE (trước) + CAUT (thận trọng) + -ION → đề phòng thận trọng từ trước = biện pháp phòng ngừa',
    alt: 'Gốc CAUT (cẩn thận): cùng họ với cautious (thận trọng), caution (sự cảnh giác).',
  },
  precede: {
    primary: 'PRE (trước) + CED (đi) → đi đứng ở phía trước = xảy ra trước, đi trước',
    alt: 'Gốc CED (đi): đối lập với proceed (tiếp tục) và follow (theo sau).',
  },
  predict: {
    primary: 'PRE (trước) + DICT (nói) → nói trước điều sắp xảy ra = dự đoán',
    alt: 'Gốc DICT (nói): cùng họ với dictate (đọc chép), contradict (phản bác).',
  },
  preserve: {
    primary: 'PRE (trước) + SERV (giữ gìn) → giữ trước khỏi hư hỏng = bảo tồn, bảo quản',
    alt: 'Gốc SERV (giữ): cùng họ với reserve (đặt trước), conserve (tiết kiệm/bảo vệ).',
  },
  prevent: {
    primary: 'PRE (trước) + VENT (đến) → đi đón chặn trước = ngăn ngừa, phòng chống',
    alt: 'Gốc VEN/VENT (đến): cùng họ với event (sự kiện), intervene (can thiệp).',
  },
  prohibit: {
    primary: 'PRO (phía trước/ngăn) + HIBIT (giữ) → giữ chặn lại phía trước = nghiêm cấm',
    alt: 'Gốc HAB/HIBIT (giữ): cùng họ với prohibitive (quá đắt/mang tính cấm), exhibit (trưng bày).',
  },
  punctual: {
    primary: 'PUNCT (điểm nhọn, đúng điểm) + -UAL → đúng ngay điểm giờ hẹn = đúng giờ',
    alt: 'Gốc PUNCT (chấm/điểm): cùng họ với punctuation (dấu câu), pinpoint (xác định chính xác).',
  },
  reconcile: {
    primary: 'RE (lại) + CON (cùng nhau) + CIL (triệu tập/gọi) → gọi ngồi lại hòa hợp = hòa giải, đối soát số liệu',
    alt: 'Hay gặp trong kế toán TOEIC: reconcile accounts (đối chiếu sổ sách).',
  },
  redundant: {
    primary: 'RE (lại) + DUND (tràn sóng, Latin unda) + -ANT → dư tràn ra ngoài mức cần = dư thừa',
    alt: 'Trong HR Anh–Mỹ: redundant còn mang nghĩa bị tinh giản biên chế.',
  },
  reflect: {
    primary: 'RE (ngược lại) + FLECT (uốn cong/hắt) → hắt ngược trở lại = phản chiếu, phản ánh, suy ngẫm',
    alt: 'Gốc FLECT/FLEX (uốn cong): cùng họ với flexible (linh hoạt).',
  },
  regardless: {
    primary: 'RE (lại) + GARD (nhìn/để ý) + -LESS (không) → không bận tâm nhìn tới = bất kể',
    alt: 'Cụm cố định hay thi TOEIC: regardless of + N/V-ing (bất kể).',
  },
  reinforce: {
    primary: 'RE (lại) + IN (vào) + FORCE (sức mạnh) → tiếp thêm sức mạnh lần nữa = củng cố, tăng cường',
    alt: 'Tiền tố RE- (lại) + force (lực): cùng họ với enforce (thực thi).',
  },
  replace: {
    primary: 'RE (lại) + PLACE (đặt chỗ) → đặt cái mới vào chỗ cũ = thay thế',
    alt: 'Cùng họ với replacement (vật/người thay thế), irreplaceable (không thể thay thế).',
  },
  represent: {
    primary: 'RE (lại) + PRESENT (hiện diện) → hiện diện thay mặt cho ai = đại diện, tượng trưng',
    alt: 'Danh từ chỉ người: representative (người đại diện).',
  },
  require: {
    primary: 'RE (lại/mạnh) + QUIR (hỏi/tìm) → đòi hỏi cần có = yêu cầu, đòi hỏi',
    alt: 'Gốc QUIR (hỏi/tìm): cùng họ với inquire (hỏi thăm), acquire (đạt được).',
  },
  reside: {
    primary: 'RE (lại) + SID (ngồi) → ngồi ở lại một nơi = cư trú, sinh sống',
    alt: 'Gốc SED/SID (ngồi): cùng họ với resident (cư dân), president (chủ tịch/tổng thống).',
  },
  resist: {
    primary: 'RE (ngược lại) + SIST (đứng) → đứng chống lại = kháng cự, cưỡng lại',
    alt: 'Gốc SIST (đứng): cùng họ với assist (hỗ trợ), consist (gồm có), persistent (kiên trì).',
  },
  restrict: {
    primary: 'RE (lại) + STRICT (siết chặt) → siết lại trong khung = hạn chế, giới hạn',
    alt: 'Gốc STRING/STRICT (siết): cùng họ với strict (nghiêm ngặt), stringent (khắt khe).',
  },
  reverse: {
    primary: 'RE (ngược lại) + VERS (quay/xoay, Latin vertere) → quay ngược lại = đảo ngược',
    alt: 'Cùng gốc VERT/VERS (quay): reversible (có thể đảo ngược), aversion (quay mặt đi = ác cảm), versatile (đa năng).',
  },
  revoke: {
    primary: 'RE (quay lại) + VOK (gọi) → gọi rút lại giấy phép đã cấp = thu hồi, hủy bỏ',
    alt: 'Gốc VOC/VOK (gọi/giọng): cùng họ với vocal (lên tiếng), advocate (ủng hộ).',
  },
  scrutinize: {
    primary: 'SCRUT (soi tìm kỹ) + -IZE (động từ) → soi xét từng chi tiết nhỏ = xem xét kỹ lưỡng',
    alt: 'Danh từ: scrutiny (sự kiểm tra gắt gao).',
  },
  simplify: {
    primary: 'SIMPL (đơn giản) + -IFY (làm cho) → làm cho dễ hiểu hơn = đơn giản hóa',
    alt: 'Hậu tố -IFY (làm cho): cùng nhóm clarify (làm rõ), verify (xác minh), modify (điều chỉnh).',
  },
  stipulate: {
    primary: 'STIPUL (điều khoản cam kết) + -ATE → ghi rõ thành điều khoản = quy định rõ trong hợp đồng',
    alt: 'Rất hay gặp trong Part 7 (hợp đồng, chính sách): the contract stipulates that...',
  },
  subordinate: {
    primary: 'SUB (bên dưới) + ORDIN (thứ bậc) + -ATE → xếp dưới cấp bậc = cấp dưới, phụ thuộc',
    alt: 'Gốc ORD/ORDIN (thứ tự): cùng họ với coordinate (phối hợp), order (trật tự).',
  },
  substitute: {
    primary: 'SUB (thay vào dưới) + STIT (đặt/đứng) + -UTE → đặt đứng thay vào vị trí cũ = thay thế',
    alt: 'Gốc STA/STIT (đứng): cùng họ với constitute (cấu thành), institute (viện/thành lập).',
  },
  supplement: {
    primary: 'SUP (lên/thêm) + PLE (lấp đầy) + -MENT → phần lấp thêm cho đủ = phần bổ sung',
    alt: 'Gốc PLE (đầy): cùng họ với complete (hoàn thành), implement (triển khai).',
  },
  surpass: {
    primary: 'SUR (lên trên) + PASS (đi qua) → vượt lên qua mặt = vượt trội hơn',
    alt: 'Đồng nghĩa với exceed / outperform.',
  },
  suspend: {
    primary: 'SUS (từ dưới) + PEND (treo) → treo tạm lên chưa cho chạy tiếp = tạm đình chỉ',
    alt: 'Gốc PEND (treo): cùng họ với pending (đang chờ), depend (phụ thuộc).',
  },
  synchronize: {
    primary: 'SYN (cùng) + CHRON (thời gian) + -IZE → chỉnh chạy cùng một nhịp thời gian = đồng bộ hóa',
    alt: 'Gốc CHRON (thời gian): cùng họ với chronological (theo trình tự thời gian).',
  },
  terminate: {
    primary: 'TERMIN (điểm cuối/ranh giới) + -ATE → đưa đến điểm kết thúc = chấm dứt (hợp đồng/việc)',
    alt: 'Gốc TERM (kết thúc): cùng họ với terminal (nhà ga cuối), determine (xác định).',
  },
  transform: {
    primary: 'TRANS (chuyển qua) + FORM (hình dạng) → đổi hẳn sang hình dạng mới = biến đổi',
    alt: 'Gốc FORM (dạng): cùng họ với reform (cải cách), inform (thông báo), uniform (đồng phục).',
  },
  transition: {
    primary: 'TRANS (chuyển qua) + IT (đi) + -ION → bước đi xuyên qua giai đoạn mới = sự chuyển tiếp',
    alt: 'Gốc IT (đi): cùng họ với exit (lối ra), itinerary (lịch trình), transit (quá cảnh).',
  },
  transmit: {
    primary: 'TRANS (sang bên kia) + MIT (gửi) → gửi truyền sang nơi khác = truyền tải, phát sóng',
    alt: 'Gốc MIT/MISS (gửi): cùng họ với submit (nộp), permit (cho phép).',
  },
  undergo: {
    primary: 'UNDER (đi qua dưới) + GO (đi) → bước qua trải nghiệm/quá trình = trải qua',
    alt: 'Collocation TOEIC kinh điển: undergo renovation / undergo training.',
  },
  undertake: {
    primary: 'UNDER (đỡ lấy) + TAKE (nhận) → nhận gánh về mình = đảm nhận, tiến hành',
    alt: 'Collocation: undertake a project / task.',
  },
  vacant: {
    primary: 'VAC (trống rỗng) + -ANT (tính từ) → đang bỏ trống không ai ngồi/dùng = còn trống',
    alt: 'Gốc VAC (trống): cùng họ với vacancy (vị trí tuyển dụng còn trống), vacation (kỳ nghỉ).',
  },
  validate: {
    primary: 'VAL (giá trị/hiệu lực) + -ID + -ATE → xác nhận còn hiệu lực = xác thực, công nhận',
    alt: 'Gốc VAL (giá trị): cùng họ với valid (hợp lệ), invalid (không hợp lệ), evaluate (đánh giá).',
  },
  violate: {
    primary: 'VIOL (cưỡng ép/xâm phạm, Latin vis = sức mạnh) + -ATE → dùng sức vượt rào quy định = vi phạm',
    alt: 'Gốc Latin VIS/VIOL (lực/bạo lực): cùng họ với violent (bạo lực), violation (sự vi phạm). Phân biệt với vinc- trong invincible (vincere = chiến thắng).',
  },
  voluntary: {
    primary: 'VOL (ý muốn) + -UNT + -ARY → làm theo ý muốn riêng = tự nguyện',
    alt: 'Cùng gốc với volunteer (tình nguyện viên).',
  },
  // === Core Unit 1–20 TOEIC words (preventing false rule splits) ===
  agenda: {
    primary: 'Gốc Latin AGENDA ("những việc cần làm", từ agere = hành động/làm) → chương trình nghị sự',
    alt: 'Cùng gốc ag- (làm/thúc đẩy) với agent (đại lý), act (hành động), agitate (khuấy động).',
  },
  briefing: {
    primary: 'BRIEF (ngắn gọn, Latin brevis) + -ING (danh từ) → buổi báo cáo nhanh, tóm tắt ngắn',
    alt: 'Gốc BREV (ngắn): cùng họ với brevity (sự ngắn gọn), abbreviate (viết tắt).',
  },
  brief: {
    primary: 'Gốc Latin BREVIS (ngắn gọn) → ngắn gọn, súc tích / bản tóm tắt',
    alt: 'Cùng họ với briefing (buổi tóm tắt), brevity (sự ngắn gọn), abbreviate (viết tắt).',
  },
  seminar: {
    primary: 'Gốc Latin SEMINARIUM (vườn ươm, từ semen = hạt giống) → nơi ươm kiến thức = hội thảo chuyên đề',
    alt: 'Không liên quan tiền tố semi- (một nửa)! Cùng họ với disseminate (gieo rắc/phổ biến).',
  },
  miss: {
    primary: 'Gốc tiếng Anh cổ MISSAN (bắn trượt, không tìm thấy) → bỏ lỡ, nhớ nhung',
    alt: 'Khác hoàn toàn gốc Latin mittere/miss- (gửi đi trong mission, permit, dismiss)!',
  },
  missing: {
    primary: 'Gốc tiếng Anh cổ MISSAN (không tìm thấy) + -ING → bị thiếu, thất lạc',
    alt: 'Khác gốc Latin mittere/miss- (gửi đi trong mission, transmit).',
  },
  mistake: {
    primary: 'MIS (sai, Bắc Âu cổ) + TAKE (cầm/hiểu) → hiểu sai/làm sai = lỗi lầm',
    alt: 'Tiền tố MIS- (sai): cùng nhóm misunderstand (hiểu lầm), misplace (đặt nhầm chỗ).',
  },
  invite: {
    primary: 'Gốc Latin INVITARE (nhã nhặn kêu gọi, mời) → mời',
    alt: 'Không phải IN (không) + VIT! Cùng họ với invitation (lời mời), uninvited (không được mời).',
  },
  invitation: {
    primary: 'Gốc Latin INVITARE (mời) + -ATION (danh từ) → lời mời, thiệp mời',
    alt: 'Không tách IN (không)! Cùng họ với invite (mời).',
  },
  discuss: {
    primary: 'DIS (tách ra khắp hướng) + CUSS (rung/đập, Latin quatere) → lật qua lật lại các ý = thảo luận',
    alt: 'Tiền tố DIS- ở đây nghĩa là "tách ra khắp phía", KHÔNG phải "không".',
  },
  discussion: {
    primary: 'DIS (tách ra các phía) + CUSS (lật/đập, Latin quatere) + -ION (danh từ) → cuộc thảo luận',
    alt: 'Cùng họ với discuss (thảo luận), concussion (chấn động).',
  },
  presentation: {
    primary: 'PRAE (trước) + ESSE/-SENS (có mặt, Latin praesentare) + -ATION (danh từ) → buổi đưa ra trước mọi người = bài thuyết trình',
    alt: 'Cùng họ với present (hiện diện/trình bày), represent (đại diện).',
  },
  representative: {
    primary: 'RE (lại) + PRAESENS (hiện diện) + -ATIVE → người hiện diện thay mặt = người đại diện',
    alt: 'Cùng họ với represent (đại diện), present (hiện diện).',
  },
  report: {
    primary: 'RE (quay lại) + PORT (mang, Latin portare) → mang thông tin quay về = báo cáo',
    alt: 'Gốc PORT (mang): cùng họ với reporter (phóng viên), export (xuất khẩu), import (nhập khẩu), portable (xách tay).',
  },
  subject: {
    primary: 'SUB (bên dưới) + JECT (ném/đặt) → đặt dưới để xét/chịu tác động = chủ đề, môn học, chịu sự',
    alt: 'Gốc JECT (ném): cùng họ với object (vật/phản đối), project (dự án), reject (từ chối). Trọng âm: n./adj. /ˈsʌb.dʒekt/, v. /səbˈdʒekt/.',
  },
  announce: {
    primary: 'AN/AD (tới) + NOUNCE (báo tin, Latin nuntiare) → báo tin tới mọi người = thông báo, công bố',
    alt: 'Gốc NUNCI/NOUNC (báo tin): cùng họ với announcement (thông báo), pronounce (phát âm/tuyên bố), denounce (lên án).',
  },
  announcement: {
    primary: 'AN/AD (tới) + NOUNCE (báo tin) + -MENT (danh từ) → bản thông báo, lời công bố',
    alt: 'Cùng họ với announce (thông báo), announcer (phát thanh viên).',
  },
  attendee: {
    primary: 'AT/AD (tới) + TEND (hướng tới) + -EE (người) → người hướng tới dự = người tham dự',
    alt: 'Gốc TEND (hướng/kéo): cùng họ với attend (tham dự), attention (sự chú ý).',
  },
  participant: {
    primary: 'PART (phần) + CIP (lấy, Latin capere) + -ANT (người) → người nhận một phần = người tham gia',
    alt: 'Gốc PART + CAP/CIP: cùng họ với participate (tham gia).',
  },
  availability: {
    primary: 'A(D) (tới) + VAIL (có giá trị/hữu ích) + -ABILITY (danh từ) → khả năng dùng được = sự sẵn có, lịch trống',
    alt: 'Cùng họ với available (sẵn có), valid (hợp lệ), value (giá trị).',
  },
  resolution: {
    primary: 'RE (triệt để) + SOLUT (tháo gỡ, Latin solvere) + -ION (danh từ) → sự tháo gỡ, nghị quyết, độ phân giải',
    alt: 'Gốc SOLV/SOLUT (tháo/giải): cùng họ với resolve (giải quyết), solution (giải pháp).',
  },
  absence: {
    primary: 'AB (xa khỏi) + SENCE (tồn tại, Latin esse) → không có mặt ở đó = sự vắng mặt',
    alt: 'Cùng gốc esse với presence (sự có mặt), present (hiện diện).',
  },
  arrangement: {
    primary: 'AR/AD (tới) + RANGE (hàng lối, Pháp rang) + -MENT (danh từ) → xếp vào hàng lối = sự sắp xếp',
    alt: 'Động từ arrange (sắp xếp) + hậu tố danh từ -MENT.',
  },
  coordination: {
    primary: 'CO (cùng) + ORDIN (thứ tự, Latin ordo) + -ATION (danh từ) → xếp cùng một trật tự = sự phối hợp, điều phối',
    alt: 'Cùng họ với coordinate (phối hợp), order (thứ tự), subordinate (cấp dưới).',
  },
  overview: {
    primary: 'OVER (từ trên cao) + VIEW (nhìn) → cái nhìn bao quát từ trên = tổng quan',
    alt: 'Từ ghép trực quan: review (xem lại), preview (xem trước), interview (phỏng vấn).',
  },
  appointment: {
    primary: 'AP/AD (tới) + POINT (điểm/định sẵn) + -MENT (danh từ) → định đúng một điểm hẹn = cuộc hẹn, sự bổ nhiệm',
    alt: 'Động từ appoint (bổ nhiệm/ấn định) + hậu tố -MENT.',
  },
  negotiation: {
    primary: 'NEG (không) + OT (nhàn rỗi, Latin otium) + -ATION (danh từ) → làm việc trao đổi = cuộc đàm phán',
    alt: 'Cùng họ với negotiate (đàm phán), negotiable (có thể thương lượng).',
  },
  // === Curated roots from "The Break-Down" (50 Greek & Latin breakdowns) ===
  astronaut: {
    primary: 'ASTRO (ngôi sao, Hy Lạp) + NAUT (thủy thủ/tàu, Hy Lạp naus) → "người đi thuyền giữa các vì sao" = phi hành gia',
    alt: 'Gốc ASTR (sao): asterisk (dấu sao *), astronomy (thiên văn học), astrology (chiêm tinh học), astronomical (cực lớn).',
  },
  astronomy: {
    primary: 'ASTRO (ngôi sao) + -NOMY (quy luật/quản lý, Hy Lạp nomos) → khoa học nghiên cứu các vì sao = thiên văn học',
    alt: 'Gốc ASTR (sao): astronaut (phi hành gia), asterisk (dấu *), astronomical (khổng lồ).',
  },
  asterisk: {
    primary: 'ASTER (ngôi sao, Hy Lạp) + -ISK (hậu tố nhỏ) → "ngôi sao nhỏ" = dấu hoa thị (*)',
    alt: 'Cùng gốc ASTR/ASTER (sao) với astronaut, astronomy.',
  },
  autobiography: {
    primary: 'AUTO (tự mình) + BIO (cuộc đời) + GRAPH (viết) + -Y → "tự viết về đời mình" = tự truyện',
    alt: 'So sánh biography (tiểu sử do người khác viết), biology (sinh học), biopic (phim tiểu sử).',
  },
  biography: {
    primary: 'BIO (sự sống/cuộc đời) + GRAPH (viết) + -Y → bài viết về cuộc đời một người = tiểu sử',
    alt: 'Cùng gốc BIO (sự sống) với biology, autobiography, biopic.',
  },
  biology: {
    primary: 'BIO (sự sống, Hy Lạp bios) + -OLOGY (ngành học) → ngành học về sự sống = sinh học',
    alt: 'Cùng gốc BIO (sự sống) với biography, autobiography, biopic.',
  },
  cancer: {
    primary: 'Gốc Latin CANCER ("con cua") → xưa bác sĩ thấy khối u lan ra giống chân cua = bệnh ung thư',
    alt: 'Tính từ: cancerous (có chứa tế bào ung thư).',
  },
  carcinogenic: {
    primary: 'CARCINO (ung thư, Hy Lạp karkinos) + GEN (tạo/sinh ra) + -IC → "gây ra ung thư" = có tính gây ung thư',
    alt: 'Cùng họ gốc karkinos ("cua") với cancer.',
  },
  century: {
    primary: 'CENT (100, Latin centum) + -URY → "100 năm" = thế kỷ',
    alt: 'Gốc CENT/CENTI (100): centenarian (người thọ 100 tuổi), centennial (lễ 100 năm), centimeter (1/100 mét).',
  },
  centennial: {
    primary: 'CENT (100) + ENN (năm, Latin annus) + -IAL → "kỷ niệm 100 năm" = lễ bách niên',
    alt: 'Gốc CENT (100) + ANN/ENN (năm): annual (hằng năm), century (thế kỷ).',
  },
  chronic: {
    primary: 'CHRON (thời gian, Hy Lạp chronos) + -IC → "kéo dài theo thời gian" = mạn tính, kinh niên',
    alt: 'Gốc CHRON (thời gian): chronicle (biên niên sử), synchronize (đồng bộ), chronological (theo trình tự thời gian).',
  },
  chronicle: {
    primary: 'CHRON (thời gian, Hy Lạp chronos) + -ICLE → bản ghi chép sắp theo thứ tự thời gian = biên niên sử',
    alt: 'Cùng gốc CHRON với chronic (mạn tính), chronometer (đồng hồ bấm giờ).',
  },
  comfortable: {
    primary: 'COM (cùng/tăng cường) + FORT (sức mạnh, Latin fortis) + -ABLE → "củng cố thêm sức lực" = thoải mái, dễ chịu',
    alt: 'Gốc FORT/FORC (mạnh): effort (nỗ lực), fortress (pháo đài), enforce (thực thi).',
  },
  effort: {
    primary: 'EF/EX (ra hết) + FORT (sức mạnh, Latin fortis) → dốc hết sức lực ra = sự nỗ lực',
    alt: 'Cùng gốc FORT (mạnh) với comfortable, fortress, force.',
  },
  commemorate: {
    primary: 'COM (cùng nhau) + MEMOR (nhớ, Latin memor) + -ATE → "cùng nhau ghi nhớ" = tưởng niệm, kỷ niệm',
    alt: 'Gốc MEMO/MEMOR (nhớ): memory (ký ức), memorial (đài tưởng niệm), immemorial (lâu đời), memo/memorandum (bản ghi nhớ).',
  },
  memorial: {
    primary: 'MEMOR (nhớ, Latin memor) + -IAL → đài/buổi để ghi nhớ = đài tưởng niệm, lễ tưởng niệm',
    alt: 'Cùng họ với memory, commemorate, memo/memorandum, memoir, memorabilia.',
  },
  memorandum: {
    primary: 'MEMOR (nhớ, Latin memor) + -ANDUM ("điều cần ghi nhớ") → bản ghi nhớ nội bộ (viết tắt: memo)',
    alt: 'Cùng họ với memory, memorable, commemorate.',
  },
  memo: {
    primary: 'Rút gọn từ MEMORANDUM (Latin: "điều cần ghi nhớ") → thông báo/ghi nhớ nội bộ',
    alt: 'Cùng họ với memory, memorial, commemorate.',
  },
  commercial: {
    primary: 'COM (cùng nhau) + MERC (hàng hóa, Latin merx) + -IAL → "cùng buôn bán hàng hóa" = thuộc thương mại',
    alt: 'Gốc MERC (hàng hóa): merchandise (hàng hóa), merchant (thương nhân), market (chợ/thị trường).',
  },
  merchant: {
    primary: 'MERC (hàng hóa, Latin merx) + -ANT (người) → người buôn bán hàng hóa = thương nhân',
    alt: 'Cùng họ với commercial (thương mại), merchandise (hàng hóa), market (thị trường).',
  },
  market: {
    primary: 'Gốc Latin MERCATUS (từ merx = hàng hóa) → nơi trao đổi hàng hóa = chợ, thị trường',
    alt: 'Cùng gốc MERC (hàng hóa) với merchant, commercial, merchandise.',
  },
  company: {
    primary: 'COM (cùng nhau) + PAN (bánh mì, Latin panis) + -Y → "người cùng chia bánh mì" = bạn đồng hành, công ty',
    alt: 'Gốc PAN (bánh mì): pantry (phòng để lương thực/bánh mì), companion (bạn đồng hành).',
  },
  complete: {
    primary: 'COM (hoàn toàn) + PLET (lấp đầy, Latin plere) → "lấp cho đầy hết" = hoàn thành, đầy đủ',
    alt: 'Gốc PLE/PLET (đầy): replete (tràn đầy), deplete (làm cạn kiệt), implement (triển khai), supplement (bổ sung).',
  },
  deplete: {
    primary: 'DE (bỏ hết/xuống) + PLET (lấp đầy, Latin plere) → "rút sạch không còn đầy" = làm cạn kiệt',
    alt: 'Đối lập với replete (no đầy), complete (hoàn thành).',
  },
  corrupt: {
    primary: 'COR/COM (cùng/hoàn toàn) + RUPT (phá vỡ, Latin rumpere) → "làm tan vỡ sự nguyên vẹn" = tham nhũng, hư hỏng',
    alt: 'Gốc RUPT (phá vỡ): rupture (sự đứt vỡ), interrupt (ngắt lời), disrupt (làm gián đoạn), bankrupt (phá sản).',
  },
  rupture: {
    primary: 'RUPT (phá vỡ, Latin rumpere) + -URE → sự đứt vỡ, rạn nứt quan hệ',
    alt: 'Cùng họ với corrupt, interrupt, disrupt, bankrupt.',
  },
  diary: {
    primary: 'DI (ngày, Latin dies) + -ARY (nơi/sổ) → "sổ ghi theo từng ngày" = nhật ký',
    alt: 'Gốc DI/DIES (ngày): diem (ngày, per diem = phụ cấp theo ngày), diurnal (hoạt động ban ngày # nocturnal).',
  },
  diurnal: {
    primary: 'DIURN (ban ngày, Latin dies) + -AL → hoạt động vào ban ngày',
    alt: 'Đối lập với nocturnal (hoạt động ban đêm). Cùng gốc với diary.',
  },
  doctor: {
    primary: 'DOC (dạy, Latin docere) + -TOR (người) → "người đủ trình độ giảng dạy" = tiến sĩ / bác sĩ',
    alt: 'Gốc DOC (dạy): docent (người thuyết minh/hướng dẫn), doctrine (học thuyết), document (tài liệu chứng minh).',
  },
  doctrine: {
    primary: 'DOC (dạy, Latin docere) + -TRINE → hệ thống lời dạy = học thuyết, giáo lý',
    alt: 'Cùng gốc DOC với doctor, document, documentary.',
  },
  eccentric: {
    primary: 'EC/EX (ra ngoài) + CENTR (tâm, Hy Lạp kentron) + -IC → "lệch khỏi tâm bình thường" = lập dị, khác thường',
    alt: 'Cùng gốc CENTR (tâm) với egocentric (tự coi mình là trung tâm), central (trung tâm).',
  },
  egocentric: {
    primary: 'EGO (cái tôi) + CENTR (tâm) + -IC → "coi cái tôi là trung tâm mọi thứ" = ích kỷ, tự cho mình là tâm',
    alt: 'Cùng gốc CENTR với eccentric, central.',
  },
  educate: {
    primary: 'E/EX (ra ngoài) + DUC (dẫn dắt, Latin ducere) + -ATE → "dẫn trí óc ra khỏi sự thiếu hiểu biết" = giáo dục',
    alt: 'Gốc DUC/DUCT (dẫn): conductor (người chỉ huy/người soát vé), produce, reduce, introduce.',
  },
  conductor: {
    primary: 'CON (cùng nhau) + DUCT (dẫn dắt) + -OR (người) → người dẫn dắt dàn nhạc / chất dẫn điện',
    alt: 'Cùng gốc DUC/DUCT với educate, conduct, produce.',
  },
  experience: {
    primary: 'EX (ra khỏi) + PER (trải qua/thử, Latin periri) + -IENCE → "hiểu biết có được khi bước ra trải qua thực tế" = kinh nghiệm',
    alt: 'Gốc PER/PERT (thử qua): expert (chuyên gia từng trải), experiment (thí nghiệm), expertise (chuyên môn).',
  },
  expert: {
    primary: 'EX (ra/hết) + PERT (từng trải/thử, Latin periri) → người đã trải qua thử thách nhiều = chuyên gia',
    alt: 'Cùng họ với experience (kinh nghiệm), experiment (thí nghiệm), expertise (chuyên môn).',
  },
  experiment: {
    primary: 'EX (ra) + PER (thử nghiệm, Latin periri) + -MENT → việc thử để tìm hiểu = thí nghiệm',
    alt: 'Cùng họ với experience, expert.',
  },
  expedition: {
    primary: 'EX (ra) + PED (bàn chân, Latin pes/pedis) + -ITION → "chuyến đi bằng chân ra xa" = cuộc thám hiểm',
    alt: 'Gốc PED (chân): expedite (gỡ vướng chân = đẩy nhanh), impede (cản chân), pedestrian (người đi bộ), pedal (bàn đạp).',
  },
  impede: {
    primary: 'IM (vào trong) + PED (bàn chân, Latin pes/pedis) → "trói/vướng chân lại" = cản trở',
    alt: 'Đối lập với expedite (gỡ vướng chân = đẩy nhanh). Cùng họ với pedestrian, pedal, expedition.',
  },
  pedestrian: {
    primary: 'PED (bàn chân, Latin pes/pedis) + -ESTRIAN → người đi bằng chân = người đi bộ',
    alt: 'Gốc PED (chân): expedite, impede, pedal, centipede (con rết = 100 chân).',
  },
  deport: {
    primary: 'DE (xuống/ra khỏi) + PORT (mang/chở, Latin portare) → chở/đưa ra khỏi nước = trục xuất',
    alt: 'Gốc PORT (mang): export, import, porter, reporter, portable, portfolio.',
  },
  portable: {
    primary: 'PORT (mang/chở, Latin portare) + -ABLE (có thể) → có thể mang theo được = gọn nhẹ, xách tay',
    alt: 'Gốc PORT (mang): portfolio, export, import, reporter, transport.',
  },
  portfolio: {
    primary: 'PORT (mang, Latin portare) + FOLIO (tờ giấy/lá, Latin folium) → "túi mang các tờ giấy" = hồ sơ năng lực, danh mục đầu tư',
    alt: 'Gốc PORT (mang) + FOLI (tờ/lá, như foliage = tán lá).',
  },
  reporter: {
    primary: 'RE (quay lại) + PORT (mang, Latin portare) + -ER (người) → "người mang thông tin về" = phóng viên',
    alt: 'Cùng họ với report (báo cáo), export, import, portable.',
  },
  extraterrestrial: {
    primary: 'EXTRA (bên ngoài) + TERR (Trái Đất/đất liền, Latin terra) + -IAL → "đến từ ngoài Trái Đất" = ngoài hành tinh',
    alt: 'Gốc TERR (đất): territory (lãnh thổ), terrain (địa hình), Mediterranean (Địa Trung Hải = biển giữa đất liền).',
  },
  terrain: {
    primary: 'TERR (đất liền, Latin terra) + -AIN → bề mặt đất đai = địa hình',
    alt: 'Cùng họ với territory (lãnh thổ), extraterrestrial (ngoài hành tinh).',
  },
  territory: {
    primary: 'TERR (đất đai, Latin terra) + -ITORY → vùng đất thuộc quản lý = lãnh thổ, địa bàn',
    alt: 'Cùng họ với terrain (địa hình), extraterrestrial.',
  },
  fluent: {
    primary: 'FLU (chảy, Latin fluere) + -ENT (tính từ) → "chảy trôi mượt mà" = lưu loát, trôi chảy',
    alt: 'Gốc FLU (chảy): affluent (giàu có — tiền chảy tới), fluid (chất lỏng), influence (ảnh hưởng), fluctuate (dao động).',
  },
  affluent: {
    primary: 'AF/AD (tới) + FLU (chảy, Latin fluere) + -ENT → "của cải chảy tới dồi dào" = giàu có, sung túc',
    alt: 'Cùng gốc FLU (chảy) với fluent, fluid, influence.',
  },
  fluid: {
    primary: 'FLU (chảy, Latin fluere) + -ID → thứ có thể chảy được = chất lỏng / linh hoạt',
    alt: 'Cùng gốc FLU (chảy) với fluent, affluent, influence.',
  },
  influence: {
    primary: 'IN (vào trong) + FLU (chảy, Latin fluere) + -ENCE → "dòng chảy tác động vào" = sự ảnh hưởng',
    alt: 'Cùng gốc FLU (chảy) với fluent, fluid, affluent.',
  },
  generate: {
    primary: 'GEN (sinh ra/tạo ra, Latin genus) + -ATE (động từ) → tạo ra, phát sinh',
    alt: 'Gốc GEN (sinh/bản chất): genius (thiên tài), generation (thế hệ), genetics (di truyền), photogenic (ăn ảnh).',
  },
  generation: {
    primary: 'GEN (sinh ra) + -ER + -ATION → nhóm người sinh ra cùng thời kỳ = thế hệ',
    alt: 'Cùng gốc GEN với generate, genius, genetics, gender.',
  },
  genius: {
    primary: 'GEN (sinh ra/thiên bẩm, Latin genus) + -IUS → người có tài năng bẩm sinh = thiên tài',
    alt: 'Cùng gốc GEN (sinh ra) với generate, generation, genetics.',
  },
  genetics: {
    primary: 'GEN (sinh ra/di truyền) + -ETICS → ngành nghiên cứu đặc điểm di truyền từ khi sinh = di truyền học',
    alt: 'Cùng gốc GEN với generate, genius, congenital (bẩm sinh).',
  },
  human: {
    primary: 'Gốc Latin HUMUS ("đất, mặt đất") → "sinh vật sống trên mặt đất" = con người',
    alt: 'Gốc HUM (đất): humane (nhân đạo), humble (khiêm tốn — sát đất), humiliate (làm nhục — dìm xuống đất).',
  },
  humane: {
    primary: 'Gốc Latin HUMANUS (từ humus = đất) → đối xử nhân ái, nhân đạo',
    alt: 'Cùng gốc với human (con người), humble (khiêm tốn), humiliate (làm bẽ mặt).',
  },
  humble: {
    primary: 'Gốc Latin HUMILIS (thấp, sát mặt đất ← humus = đất) → "giữ mình gần mặt đất" = khiêm tốn',
    alt: 'Cùng gốc HUM (đất) với human, humane, humiliate.',
  },
  humiliate: {
    primary: 'HUMIL (thấp xuống đất, Latin humus) + -ATE → "dìm ai xuống sát đất" = làm nhục, làm bẽ mặt',
    alt: 'Cùng gốc HUM (đất) với humble, human, humane.',
  },
  identify: {
    primary: 'IDENT (giống hệt, Latin idem) + -IFY (làm cho) → xác định xem có phải đúng là một đối tượng không = nhận diện',
    alt: 'Gốc IDENT (giống hệt): identical (giống hệt nhau), identity (danh tính).',
  },
  identical: {
    primary: 'IDENT (giống hệt, Latin idem) + -ICAL → giống hệt nhau hoàn toàn',
    alt: 'Cùng gốc IDENT với identify (nhận diện), identity (danh tính).',
  },
  identity: {
    primary: 'IDENT (giống hệt, Latin idem) + -ITY → bản chất khiến một người luôn là chính họ = danh tính, bản sắc',
    alt: 'Cùng gốc IDENT với identify, identical.',
  },
  independent: {
    primary: 'IN (không) + DE (xuống/từ) + PEND (treo, Latin pendere) + -ENT → "không treo phụ thuộc vào ai" = độc lập',
    alt: 'Gốc PEND (treo): depend (phụ thuộc), pendant (mặt dây chuyền), pending (đang treo chờ duyệt), pendulum (con lắc).',
  },
  ineffable: {
    primary: 'IN (không) + EF/EX (ra ngoài) + FA (nói, Latin fari) + -BLE → "không thể thốt thành lời" = khôn tả',
    alt: 'Gốc FA (nói): affable (dễ bắt chuyện), famous (được nhiều người nói đến), fate (điều đã định nói), infant (trẻ chưa biết nói).',
  },
  infant: {
    primary: 'IN (không) + FA (nói, Latin fari) + -NT → "đứa trẻ chưa biết nói" = trẻ sơ sinh',
    alt: 'Cùng gốc FA (nói) với famous, fate, ineffable, affable.',
  },
  famous: {
    primary: 'FAM (tiếng nói/lời đồn, Latin fari) + -OUS → "được nhiều người nhắc tên" = nổi tiếng',
    alt: 'Cùng gốc FA (nói) với infant, fate, ineffable.',
  },
  innocent: {
    primary: 'IN (không) + NOC (gây hại, Latin nocere) + -ENT → "không gây hại" = vô tội, ngây thơ',
    alt: 'Gốc NOC/NOX (gây hại): innocuous (vô hại), noxious (độc hại), obnoxious (khó chịu/gây phiền).',
  },
  instruct: {
    primary: 'IN (vào trong) + STRUCT (xây, Latin struere) → "xây kiến thức vào bên trong" = hướng dẫn, chỉ dạy',
    alt: 'Gốc STRUCT (xây): construct (xây cùng nhau), destruction (phá hủy), obstruct (xây chắn đường), structure (cấu trúc).',
  },
  construct: {
    primary: 'CON (cùng nhau) + STRUCT (xây, Latin struere) → "ghép các phần xây cùng nhau" = xây dựng',
    alt: 'Cùng gốc STRUCT (xây) với instruct, obstruct, destruction, structure.',
  },
  obstruct: {
    primary: 'OB (chắn ngược lại) + STRUCT (xây, Latin struere) → "xây chắn ngang đường" = cản trở, gây tắc nghẽn',
    alt: 'Cùng gốc STRUCT (xây) với construct, instruct, infrastructure.',
  },
  structure: {
    primary: 'STRUCT (xây, Latin struere) + -URE → cách các phần được xây dựng gắn kết = cấu trúc, công trình',
    alt: 'Cùng gốc STRUCT với construct, instruct, obstruct, infrastructure.',
  },
  invincible: {
    primary: 'IN (không) + VINC (chinh phục/đánh bại, Latin vincere) + -IBLE → "không thể bị đánh bại" = bất khả chiến bại',
    alt: 'Gốc VINC/VICT (chinh phục): victory (chiến thắng), convince (thuyết phục), evict (trục xuất). Khác gốc vis trong violate/violent!',
  },
  legal: {
    primary: 'LEG (luật pháp, Latin lex/legis) + -AL → thuộc pháp luật = hợp pháp',
    alt: 'Gốc LEG (luật): legalize (hợp pháp hóa), legitimate (chính đáng), legislature (cơ quan lập pháp). (Phân biệt với eligible từ legere = chọn).',
  },
  legalize: {
    primary: 'LEG (luật pháp, Latin lex/legis) + -AL + -IZE (làm cho) → "làm cho hợp pháp" = hợp pháp hóa',
    alt: 'Cùng họ với legal (hợp pháp), legitimate (chính đáng), legislature (cơ quan lập pháp).',
  },
  legislation: {
    primary: 'LEG (luật, Latin lex) + -IS + LAT (đem ra) + -ION → việc ban hành luật = pháp luật, đạo luật',
    alt: 'Cùng họ với legal, legalize, legislature (cơ quan lập pháp).',
  },
  legislature: {
    primary: 'LEG (luật, Latin lex) + LAT (đưa ra) + -URE → "cơ quan làm luật" = cơ quan lập pháp',
    alt: 'Cùng gốc LEG (luật) với legal, legalize, legislation.',
  },
  lunatic: {
    primary: 'LUNA (Mặt Trăng, Latin) + -TIC → quan niệm xưa Mặt Trăng gây điên loạn = người điên khùng',
    alt: 'Gốc LUNA (trăng): lunar (thuộc Mặt Trăng). Mẹo nhớ thêm: fan + lunatic ≈ fanatic (cuồng tín).',
  },
  naive: {
    primary: 'NA/NAT (sinh ra, Latin nativus = mới sinh/tự nhiên) → "tâm trí như mới sinh vào đời" = ngây thơ, thiếu kinh nghiệm',
    alt: 'Gốc NA/NAT (sinh ra): native (bản địa), natal (liên quan sinh nở), prenatal (trước sinh), postnatal (sau sinh).',
  },
  native: {
    primary: 'NAT (sinh ra, Latin nasci/natus) + -IVE → sinh ra ở một nơi nào đó = bản địa, người bản xứ',
    alt: 'Cùng gốc NAT (sinh) với natal, prenatal, postnatal, naive.',
  },
  natal: {
    primary: 'NAT (sinh ra, Latin natus) + -AL → liên quan đến việc sinh nở',
    alt: 'Cùng họ với prenatal (trước sinh), postnatal (sau sinh), neonatal (sơ sinh), native (bản xứ).',
  },
  prenatal: {
    primary: 'PRE (trước) + NAT (sinh nở, Latin natus) + -AL → trước khi sinh = tiền sản',
    alt: 'Đối lập với postnatal (sau sinh); cùng nhóm antenatal (Anh–Anh).',
  },
  postnatal: {
    primary: 'POST (sau) + NAT (sinh nở, Latin natus) + -AL → sau khi sinh = hậu sản',
    alt: 'Đối lập với prenatal (trước sinh); tương tự postpartum (sau sinh).',
  },
  nauseous: {
    primary: 'NAUS (tàu/biển, Hy Lạp naus) + -EOUS → "cảm giác như say sóng" = buồn nôn',
    alt: 'Gốc NAUS/NAUT (tàu/biển): astronaut (phi hành gia), nautical (thuộc hàng hải).',
  },
  nautical: {
    primary: 'NAUT (thủy thủ/tàu biển, Hy Lạp naus) + -ICAL → liên quan đến tàu biển, hàng hải',
    alt: 'Cùng gốc với astronaut (phi hành gia), nauseous (buồn nôn như say sóng).',
  },
  nocturnal: {
    primary: 'NOCT (ban đêm, Latin nox) + -URNAL → hoạt động vào ban đêm',
    alt: 'Đối lập với diurnal (ban ngày). Cùng gốc với equinox (xuân/thu phân — ngày đêm bằng nhau), nocturne.',
  },
  equinox: {
    primary: 'EQUI (bằng nhau) + NOX (ban đêm, Latin nox) → "đêm dài bằng ngày" = điểm xuân phân / thu phân',
    alt: 'Gốc EQU (bằng) + NOCT/NOX (đêm): cùng họ với nocturnal (ban đêm), equal (bằng nhau).',
  },
  nominal: {
    primary: 'NOM (tên gọi, Latin nomen) + -INAL → "chỉ trên danh nghĩa / mức tượng trưng" = danh nghĩa, rất nhỏ (phí)',
    alt: 'Gốc NOM/NOMIN (tên): nominate (gọi tên đề cử), nominee (người được đề cử).',
  },
  nominate: {
    primary: 'NOMIN (tên gọi, Latin nomen) + -ATE → "xướng tên chọn ra" = đề cử',
    alt: 'Cùng họ với nominee (người được đề cử), nominal (trên danh nghĩa).',
  },
  nominee: {
    primary: 'NOMIN (tên gọi, Latin nomen) + -EE (người được) → người được gọi tên = ứng cử viên được đề cử',
    alt: 'Cùng họ với nominate (đề cử), nominal (danh nghĩa).',
  },
  obstacle: {
    primary: 'OB (ngược lại/chắn đường) + STA (đứng, Latin stare) + -CLE → "thứ đứng chắn ngang đường" = chướng ngại vật',
    alt: 'Gốc STA (đứng): circumstance (hoàn cảnh xung quanh), establish (thiết lập vững), stable (ổn định), stance (lập trường), stature (tầm vóc).',
  },
  circumstance: {
    primary: 'CIRCUM (xung quanh) + STA (đứng, Latin stare) + -ANCE → "mọi thứ đứng xung quanh bạn" = hoàn cảnh, tình huống',
    alt: 'Cùng gốc STA (đứng) với obstacle, stable, stance, stature.',
  },
  establish: {
    primary: 'E/ES + STABL (đứng vững, Latin stabilire) + -ISH → làm cho đứng vững chắc = thành lập, thiết lập',
    alt: 'Cùng gốc STA (đứng) với stable (ổn định), obstacle (chướng ngại).',
  },
  propose: {
    primary: 'PRO (về phía trước) + POSE (đặt, Latin ponere) → "đặt ý tưởng ra phía trước để cân nhắc" = đề xuất',
    alt: 'Gốc POS/PON (đặt): compose (ghép lại), expose (phơi bày ra ngoài), position (vị trí), postpone (đặt ra sau = hoãn).',
  },
  compose: {
    primary: 'COM (cùng nhau) + POSE (đặt) → "đặt các phần lại với nhau" = soạn thảo, cấu thành',
    alt: 'Cùng gốc POS/PON với propose, expose, position, component.',
  },
  expose: {
    primary: 'EX (ra ngoài) + POSE (đặt) → "đặt phơi ra ánh sáng" = phơi bày, tiết lộ',
    alt: 'Cùng gốc POS/PON với propose, compose, position.',
  },
  recognize: {
    primary: 'RE (lại) + COG (biết, Latin cognoscere) + -IZE → "gặp lại thì biết ra" = nhận ra, công nhận',
    alt: 'Gốc COG (biết): cognitive (thuộc nhận thức), cognition (sự nhận thức), incognito (ẩn danh = không ai biết).',
  },
  cognitive: {
    primary: 'COG (biết, Latin cognoscere) + -ITIVE → liên quan đến khả năng nhận thức, tư duy',
    alt: 'Cùng gốc COG với recognize (nhận ra), cognition (nhận thức), incognito (ẩn danh).',
  },
  cognition: {
    primary: 'COG (biết, Latin cognoscere) + -ITION → trạng thái/quá trình nhận biết = nhận thức',
    alt: 'Cùng gốc COG với recognize, cognitive, incognito.',
  },
  religious: {
    primary: 'RE (lại) + LIG (buộc, nối, Latin ligare) + -IOUS → "gắn kết lại với điều thiêng liêng" = thuộc tôn giáo',
    alt: 'Gốc LIG/LI (buộc/nối): alliance (liên minh gắn kết), liable (bị ràng buộc trách nhiệm pháp lý), ligament (dây chằng).',
  },
  alliance: {
    primary: 'AL/AD (tới) + LI (buộc/gắn, Latin ligare) + -ANCE → "những bên gắn kết lại cùng nhau" = liên minh',
    alt: 'Cùng gốc LIG/LI (buộc/nối) với liable, religious, obligation.',
  },
  liable: {
    primary: 'LI (buộc/ràng buộc, Latin ligare) + -ABLE → "bị buộc vào trách nhiệm pháp lý" = chịu trách nhiệm, dễ bị',
    alt: 'Cùng gốc LIG/LI với alliance (liên minh), obligation (nghĩa vụ).',
  },
  vague: {
    primary: 'Gốc Latin VAGUS ("lang thang", từ vagari) → ý nghĩa trôi lang thang không rõ ràng = mơ hồ',
    alt: 'Gốc VAG (lang thang): vagabond (kẻ lang thang), vagrant (người vô gia cư lang thang).',
  },
  vagrant: {
    primary: 'VAG (lang thang, Latin vagari) + -RANT → người lang thang không cố định',
    alt: 'Cùng gốc VAG với vague (mơ hồ), vagabond (kẻ lang thang).',
  },
  vice: {
    primary: 'Nghĩa 1 (phó/thay thế): Latin VICE = "thay vị trí cho" (vd: vice president) | Nghĩa 2 (tật xấu): Latin VITIUM = "lỗi/khuyết điểm" (cùng họ vicious)',
    alt: 'Hai gốc Latin khác nhau trùng cách viết tiếng Anh: vice- (thay mặt) vs vice (thói xấu, lỗi đạo đức).',
  },
  vicious: {
    primary: 'VIC (lỗi/khuyết điểm, Latin vitium) + -IOUS → đầy khiếm khuyết ác độc = hung dữ, độc ác',
    alt: 'Cùng gốc vitium với vice (tật xấu).',
  },
  vital: {
    primary: 'VIT (sự sống, Latin vita) + -AL → "gắn liền với sự sống" = thiết yếu, sống còn',
    alt: 'Gốc VIT/VIV (sống): revive (hồi sinh), viable (khả thi/sống được), vivacious (sôi nổi), vivid (sống động), vitamin (dưỡng chất cho sự sống).',
  },
  revive: {
    primary: 'RE (lại) + VIV (sống, Latin vivere) → "làm sống lại" = hồi sinh, khôi phục',
    alt: 'Cùng gốc VIT/VIV (sống) với vital, viable, vivid, vitamin.',
  },
  viable: {
    primary: 'VI (sống, Latin vita) + -ABLE (có thể) → "có thể tồn tại/sống được" = khả thi',
    alt: 'Cùng gốc VIT/VIV (sống) với vital, revive, vivid.',
  },
  vivid: {
    primary: 'VIV (sống, Latin vivere) + -ID → "đầy sức sống" = sinh động, rực rỡ',
    alt: 'Cùng gốc VIT/VIV với vital, revive, viable.',
  },
  vitamin: {
    primary: 'VITA (sự sống, Latin) + AMINE (hợp chất amin) → dưỡng chất thiết yếu cho sự sống',
    alt: 'Cùng gốc VIT (sống) với vital, revive, viable.',
  },
  // === Curated roots from "The Very Boring Yet Advanced Vocabulary Book" ===
  agriculture: {
    primary: 'AGRI (đồng ruộng, Latin ager) + CULTURE (chăm sóc/canh tác) → canh tác đồng ruộng = nông nghiệp',
    alt: 'Gốc AGRI (ruộng): agrarian (thuần nông), agronomy (nông học).',
  },
  agrarian: {
    primary: 'AGR (đồng ruộng, Latin ager) + -ARIAN → liên quan đến nông nghiệp/đất đai = thuần nông',
    alt: 'Cùng gốc với agriculture (nông nghiệp), agronomy (nông học).',
  },
  arable: {
    primary: 'AR (cày bừa, Latin arare) + -ABLE (có thể) → "có thể cày trồng được" = đất canh tác được',
    alt: 'Gốc Latin arare = cày bừa đất.',
  },
  economy: {
    primary: 'ECO (nhà/hộ gia đình, Hy Lạp oikos) + -NOMY (quản lý, nomos) → "quản lý việc nhà" → mở rộng thành nền kinh tế',
    alt: 'Tiền tố ECO- (nhà/môi trường): ecology (sinh thái học), economical (tiết kiệm).',
  },
  husband: {
    primary: 'Nghĩa cổ/động từ (tiết kiệm khôn ngoan): từ Bắc Âu/Anh cổ húsbóndi ("chủ hộ") → "quản lý tài nguyên gia đình khôn ngoan"',
    alt: 'Cùng gốc với animal husbandry (chăn nuôi gia súc).',
  },
  pastor: {
    primary: 'Gốc Latin PASCERE/PASTUS ("cho ăn/chăn thả") → nghĩa gốc "người chăn cừu" → mục sư (chăm lo tín đồ)',
    alt: 'Cùng gốc với pasture (đồng cỏ chăn thả).',
  },
  pasture: {
    primary: 'Gốc Latin PASCERE/PASTUS ("cho ăn/chăn thả") → đồng cỏ được quản lý cho gia súc gặm',
    alt: 'Cùng gốc với pastor (mục sư — người chăn dắt).',
  },
  draft: {
    primary: 'Gốc Đức DRAW/DRAG ("kéo"): kéo vật nặng (draft animal) / kéo vào quân ngũ (draftee) / kéo ý tưởng ra giấy (bản nháp)',
    alt: 'Cùng họ gốc kéo với draw, drag, withdraw (kéo lùi = rút tiền).',
  },
  emit: {
    primary: 'E (ra ngoài) + MIT (gửi/phóng, Latin mittere) → phóng/tỏa ra ngoài = phát ra, thải ra',
    alt: 'Gốc MIT/MISS (gửi): emission (khí thải/sự phát ra), submit (nộp), transmit (truyền).',
  },
  emission: {
    primary: 'E (ra ngoài) + MISS (gửi/phóng, Latin mittere) + -ION → việc thải ra ngoài = khí thải, sự phát xạ',
    alt: 'Cùng họ với emit (phát ra), transmit (truyền tải).',
  },
  perish: {
    primary: 'PER (xuyên qua/hết) + ISH (đi, Latin ire) → "đi qua hết vòng đời" = hư hỏng, diệt vong',
    alt: 'Cùng họ với perishable (dễ hư hỏng — thực phẩm), non-perishable (bảo quản lâu).',
  },
  perishable: {
    primary: 'PER (qua hết) + ISH (đi) + -ABLE → "dễ đi đến hư hỏng" = (thực phẩm) dễ hỏng, mau thiu',
    alt: 'Đối lập với non-perishable (thực phẩm khó hỏng, đóng hộp).',
  },
  monoculture: {
    primary: 'MONO (một, Hy Lạp) + CULTURE (canh tác) → canh tác duy nhất một loại cây = độc canh',
    alt: 'Đối lập với polyculture (POLY = nhiều → xen canh/canh tác đa dạng).',
  },
  polyculture: {
    primary: 'POLY (nhiều, Hy Lạp) + CULTURE (canh tác) → trồng nhiều loại cây cùng nhau = xen canh',
    alt: 'Đối lập với monoculture (MONO = một → độc canh).',
  },
  pesticide: {
    primary: 'PEST (sâu hại) + -ICIDE (giết/diệt, Latin caedere) → thuốc diệt sâu hại / thuốc trừ sâu',
    alt: 'Hậu tố -CIDE (giết): herbicide (diệt cỏ), insecticide (diệt côn trùng), fungicide (diệt nấm), rodenticide (diệt chuột).',
  },
  herbicide: {
    primary: 'HERB (cỏ/thực vật) + -ICIDE (giết/diệt, Latin caedere) → thuốc diệt cỏ',
    alt: 'Cùng hậu tố -CIDE (diệt) với pesticide, insecticide, fungicide, homicide.',
  },
  insecticide: {
    primary: 'INSECT (côn trùng) + -ICIDE (giết/diệt, Latin caedere) → thuốc diệt côn trùng',
    alt: 'Cùng hậu tố -CIDE với pesticide, herbicide, fungicide.',
  },
  fungicide: {
    primary: 'FUNG (nấm) + -ICIDE (giết/diệt, Latin caedere) → thuốc diệt nấm',
    alt: 'Cùng hậu tố -CIDE với pesticide, herbicide, insecticide.',
  },
  cure: {
    primary: 'Gốc Latin CURARE ("chăm sóc/bảo quản") → chăm sóc cho khỏi bệnh (chữa trị) / bảo quản thực phẩm khỏi hỏng (muối/ủ)',
    alt: 'Cùng gốc CUR (chăm lo) với accurate (chăm chút kỹ = chính xác), secure (an toàn), curious (tò mò).',
  },
  conceive: {
    primary: 'CON (cùng/hoàn toàn) + CEIVE (giữ/nắm, Latin capere) → "nắm giữ ý tưởng hoặc thai nghén" = hình dung, thụ thai',
    alt: 'Gốc CAP/CEPT/CEIVE (nắm): conception (sự thụ thai/quan niệm), contraception (ngừa thai), receive, accept.',
  },
  contraception: {
    primary: 'CONTRA (chống lại) + CEPT (nắm/thụ thai, Latin capere) + -ION → biện pháp tránh thai',
    alt: 'Tiền tố CONTRA- (chống lại): cùng nhóm contraindicated (chống chỉ định), contraband (hàng lậu).',
  },
  contraindicated: {
    primary: 'CONTRA (chống lại) + INDICATE (chỉ định) + -ED → "chống lại việc chỉ định" = chống chỉ định',
    alt: 'Tiền tố CONTRA- (ngược/chống): cùng nhóm contraception, contrast, contradict.',
  },
  aversion: {
    primary: 'A/AB (xa ra) + VERS (quay, Latin vertere) + -ION → "quay mặt đi chỗ khác" = sự ác cảm, chán ghét',
    alt: 'Gốc VERT/VERS (quay): averse (không thích), reverse (đảo ngược), convert (chuyển đổi).',
  },
  averse: {
    primary: 'A/AB (xa ra) + VERS (quay, Latin vertere) → "quay đi khỏi" = không thích, né tránh',
    alt: 'Danh từ: aversion (sự ác cảm). Thường gặp: risk-averse (ngại rủi ro).',
  },
  complication: {
    primary: 'COM (cùng) + PLIC (gấp/rối, Latin plicare) + -ATION → "nhiều lớp rối vào nhau" = sự phức tạp, biến chứng',
    alt: 'Gốc PLIC (gấp): duplicate (gấp đôi), explicit (mở trải rõ), implicit (gấp kín).',
  },
  congenital: {
    primary: 'CON (cùng với) + GEN (sinh ra, Latin genus) + -ITAL → "có sẵn cùng lúc sinh ra" = bẩm sinh',
    alt: 'Rất dễ nhầm với congenial (cùng tính tình → hợp tính, dễ chịu)!',
  },
  congenial: {
    primary: 'CON (cùng) + GENIAL (tính tình/bản chất) → "cùng bản chất/sở thích" = hợp tính, dễ chịu',
    alt: 'Phân biệt với congenital (bẩm sinh — từ GEN = sinh ra)!',
  },
  compatible: {
    primary: 'COM (cùng nhau) + PAT (chịu/hòa hợp, Latin pati) + -IBLE → có thể dùng/hợp chung được = tương thích',
    alt: 'Đối lập: incompatible (không tương thích).',
  },
  incompatible: {
    primary: 'IN (không) + COM (cùng) + PAT (hòa hợp, Latin pati) + -IBLE → không thể hòa hợp/dùng chung = không tương thích',
    alt: 'Đối lập: compatible (tương thích).',
  },
  transfusion: {
    primary: 'TRANS (qua) + FUS (đổ, Latin fundere) + -ION → "đổ chất lỏng chuyển sang" = sự truyền máu',
    alt: 'Cùng gốc FUS/FUND (đổ) với refund (đổ tiền trả lại), fuse (hòa làm một).',
  },
  transplant: {
    primary: 'TRANS (sang nơi khác) + PLANT (trồng/cấy) → chuyển sang trồng/cấy chỗ khác = cấy ghép, giâm cấy',
    alt: 'Tiền tố TRANS- (chuyển qua): transfer (chuyển giao), transform (biến đổi), transfusion (truyền máu).',
  },
  literacy: {
    primary: 'LITER (chữ viết, Latin littera) + -ACY → khả năng đọc và viết = sự biết chữ',
    alt: 'Cùng họ: literate (biết chữ), illiterate (mù chữ), literature (văn học).',
  },
  literate: {
    primary: 'LITER (chữ viết, Latin littera) + -ATE → có khả năng đọc và viết = biết chữ, có học thức',
    alt: 'Đối lập: illiterate (mù chữ). So sánh: numerate (giỏi tính toán).',
  },
  illiterate: {
    primary: 'IL (không) + LITER (chữ viết, Latin littera) + -ATE → không đọc viết được = mù chữ',
    alt: 'Tiền tố phủ định IL- đứng trước chữ L: cùng nhóm illegal, illogical.',
  },
  numeracy: {
    primary: 'NUMER (con số, Latin numerus) + -ACY → khả năng tính toán với con số = kỹ năng số học',
    alt: 'Cùng họ: numerate (thành thạo tính toán), innumerable (vô số), numerous (nhiều).',
  },
  numerate: {
    primary: 'NUMER (con số, Latin numerus) + -ATE → biết tính toán căn bản = rành số học',
    alt: 'Đối lập: innumerate (kém tính toán).',
  },
  dysfunctional: {
    primary: 'DYS (xấu/trục trặc, Hy Lạp) + FUNCTION (chức năng) + -AL → hoạt động lỗi/bất thường = rối loạn chức năng',
    alt: 'Tiền tố DYS- (khó/xấu): dyslexia (khó đọc), dysgraphia (khó viết), dyscalculia (khó tính toán).',
  },
  dyslexia: {
    primary: 'DYS (khó/rối loạn) + LEX (từ ngữ, Hy Lạp lexis) + -IA → rối loạn khả năng đọc từ = chứng khó đọc',
    alt: 'Cùng tiền tố DYS-: dysgraphia (khó viết — graph), dyscalculia (khó tính toán — calcu).',
  },
  labor: {
    primary: 'Gốc Latin LABOR ("công việc nặng nhọc") → lao động chân tay / cơn chuyển dạ sinh nở',
    alt: 'Cùng gốc LABOR: collaborate (làm việc cùng nhau), laborious (tốn nhiều công sức), elaborate (tỉ mỉ).',
  },
  laborious: {
    primary: 'LABOR (lao động vất vả, Latin) + -IOUS (đầy) → tốn nhiều công sức = cực nhọc, vất vả',
    alt: 'Cùng gốc với labor (lao động), collaborate (hợp tác).',
  },
  cardiology: {
    primary: 'CARDIO (tim, Hy Lạp kardia) + -OLOGY (ngành học) → ngành y học về tim = tim mạch học',
    alt: 'Cùng gốc CARDIO (tim): cardiac (thuộc tim), cardiologist (bác sĩ tim mạch).',
  },
  neurology: {
    primary: 'NEURO (dây thần kinh, Hy Lạp neuron) + -OLOGY (ngành học) → ngành y học về thần kinh = thần kinh học',
    alt: 'Cùng họ: neurologist (bác sĩ thần kinh), neurosurgeon (bác sĩ phẫu thuật thần kinh).',
  },
  pediatrics: {
    primary: 'PED (trẻ em, Hy Lạp pais) + IATR (chữa trị) + -ICS → ngành y chăm sóc trẻ em = nhi khoa',
    alt: 'Chú ý phân biệt PED Hy Lạp ("trẻ em" trong pediatrics) với PED Latin ("bàn chân" trong pedal, pedestrian, expedite)!',
  },
  hematology: {
    primary: 'HEMA (máu, Hy Lạp haima) + -OLOGY (ngành học) → ngành nghiên cứu máu = huyết học',
    alt: 'Cùng gốc HEMA/HEMO (máu): hemorrhage (xuất huyết), hemophilia (máu khó đông), anemia (thiếu máu).',
  },
  hepatitis: {
    primary: 'HEPA (gan, Hy Lạp hepar) + -ITIS (viêm) → "viêm gan" = bệnh viêm gan',
    alt: 'Hậu tố -ITIS (viêm): mastitis (viêm tuyến vú), otitis (viêm tai), arthritis (viêm khớp).',
  },
  perimeter: {
    primary: 'PERI (xung quanh, Hy Lạp) + METER (đo) → "số đo xung quanh" = chu vi',
    alt: 'Tiền tố PERI- (xung quanh): perinatal (quanh thời kỳ sinh nở).',
  },
  neonatal: {
    primary: 'NEO (mới, Hy Lạp) + NAT (sinh ra, Latin natus) + -AL → "mới sinh" = thuộc trẻ sơ sinh',
    alt: 'Kết hợp NEO- (mới) + NAT (sinh): cùng họ với prenatal (trước sinh), postnatal (sau sinh).',
  },
  postpartum: {
    primary: 'POST (sau) + PARTUM (sinh nở, Latin partus) → "sau khi sinh" = giai đoạn hậu sản',
    alt: 'Tương đương postnatal (sau sinh).',
  },
  ophthalmology: {
    primary: 'OPHTHALM (mắt, Hy Lạp) + -OLOGY (ngành học) → ngành y khoa nghiên cứu và mổ mắt = nhãn khoa',
    alt: 'Liên hệ optometry (đo mắt/kê kính — từ OPT = nhìn/mắt), myopia (cận thị), hyperopia (viễn thị).',
  },
  optometry: {
    primary: 'OPT (mắt/thị lực, Hy Lạp) + -METRY (đo lường) → đo khám mắt và kê kính = khúc xạ nhãn khoa',
    alt: 'Cùng gốc OP/OPT (mắt): optical (quang học), myopia (cận thị), hyperopia (viễn thị).',
  },
  anemia: {
    primary: 'AN (không có, Hy Lạp) + EMIA (máu, haima) → "không đủ máu" = bệnh thiếu máu',
    alt: 'So sánh leukemia (LEUK = trắng + EMIA = máu → bệnh bạch cầu/máu trắng).',
  },
  leukemia: {
    primary: 'LEUK (trắng, Hy Lạp) + EMIA (máu) → ung thư tế bào máu trắng = bệnh bạch cầu',
    alt: 'Cùng hậu tố -EMIA (máu) với anemia (thiếu máu).',
  },
  menopause: {
    primary: 'MENO (tháng/chu kỳ trăng, Hy Lạp men) + PAUSE (dừng) → "dừng chu kỳ hàng tháng" = mãn kinh',
    alt: 'Tiền tố MENO- gắn với chu kỳ tháng (menstrual).',
  },
  contraband: {
    primary: 'CONTRA (chống/ngược lại) + BAND (lệnh cấm) → "hàng đi ngược lệnh cấm" = hàng buôn lậu',
    alt: 'Tiền tố CONTRA- (chống lại): cùng nhóm contraindicated, contraception, contradict.',
  },
  intravenous: {
    primary: 'INTRA (bên trong) + VEN (tĩnh mạch, Latin vena) + -OUS → "đi vào trong tĩnh mạch" = truyền tĩnh mạch (IV)',
    alt: 'Tiền tố INTRA- (bên trong): cùng nhóm intrauterine (trong tử cung).',
  },
  reversible: {
    primary: 'RE (ngược lại) + VERS (quay) + -IBLE (có thể) → có thể quay trở lại trạng thái cũ = có thể đảo ngược',
    alt: 'Đối lập: irreversible (không thể đảo ngược).',
  },
  // === Audited TOEIC etymology corrections ===
  career: {
    primary: 'Gốc Latin CARRARIA (đường xe ngựa chạy, từ carrus = xe kéo) → con đường sự nghiệp, nghề nghiệp',
    alt: 'KHÔNG phải care + -er! Cùng gốc Latin với car (xe hơi), carry (chở), carriage (toa xe).',
  },
  important: {
    primary: 'IM (vào trong) + PORT (mang, Latin importare) + -ANT → mang trọng lượng/ý nghĩa vào = quan trọng',
    alt: 'Gốc PORT (mang/chở): cùng họ với import (nhập khẩu), export (xuất khẩu), report (báo cáo).',
  },
  instructor: {
    primary: 'IN (vào trong) + STRUCT (xây dựng, Latin instruere) + -OR (người) → người xây kiến thức vào người học = giảng viên',
    alt: 'Gốc STRUCT (xây): cùng họ với instruct (hướng dẫn), construct (xây dựng), structure (cấu trúc).',
  },
  facilitator: {
    primary: 'FACIL (dễ dàng, Latin facilis) + -ITATE (làm cho) + -OR (người) → người giúp việc diễn ra trơn tru = người điều phối',
    alt: 'Cùng gốc với facilitate (tạo điều kiện), facility (cơ sở vật chất/sự dễ dàng).',
  },
  improvement: {
    primary: 'IM/EN (vào trong) + PROW (lợi ích, Latin prodesse) + -MENT (danh từ) → sự tạo thêm lợi ích = sự cải thiện',
    alt: 'Từ gốc Anglo-French emprower (làm sinh lời/tốt hơn) — không liên quan trực tiếp đến prove (chứng minh).',
  },
  innovative: {
    primary: 'IN (vào trong) + NOV (mới, Latin novus) + -ATIVE (tính từ) → đưa cái mới vào = có tính đổi mới, sáng tạo',
    alt: 'Gốc NOV (mới): cùng họ với innovation (sự đổi mới), renovate (cải tạo), novel (mới lạ).',
  },
  innovation: {
    primary: 'IN (vào trong) + NOV (mới, Latin novus) + -ATION (danh từ) → việc đưa cái mới vào = sự đổi mới, sáng kiến',
    alt: 'Gốc NOV (mới): cùng họ với innovative (đổi mới), renovate (tân trang).',
  },
  impressive: {
    primary: 'IM (vào trong) + PRESS (ấn, Latin imprimere) + -IVE (tính từ) → ấn sâu dấu vào tâm trí = ấn tượng',
    alt: 'Gốc PRESS (ấn): cùng họ với impression (ấn tượng), express (bày tỏ), compress (nén).',
  },
  informative: {
    primary: 'IN (vào trong) + FORM (định hình, Latin informare) + -ATIVE (tính từ) → định hình kiến thức vào tâm trí = nhiều thông tin bổ ích',
    alt: 'Gốc FORM (hình dạng): cùng họ với inform (thông báo), information (thông tin), reform (cải cách).',
  },
  inpatient: {
    primary: 'IN (bên trong) + PATIENT (bệnh nhân, Latin patiens = người chịu đựng) → bệnh nhân nằm lại trong bệnh viện = nội trú',
    alt: 'Đối lập: outpatient (bệnh nhân ngoại trú).',
  },
  outpatient: {
    primary: 'OUT (bên ngoài) + PATIENT (bệnh nhân) → bệnh nhân khám xong về ngoài bệnh viện = ngoại trú',
    alt: 'Đối lập: inpatient (bệnh nhân nội trú).',
  },
  inject: {
    primary: 'IN (vào trong) + JECT (ném/đưa, Latin jacere) → đưa thuốc vào bên trong cơ thể = tiêm',
    alt: 'Gốc JECT (ném/đưa): cùng họ với project (dự án), reject (từ chối), subject (chủ đề).',
  },
  include: {
    primary: 'IN (vào trong) + CLUD (đóng/khép, Latin claudere) → khép gộp vào bên trong = bao gồm',
    alt: 'Gốc CLUD/CLUS (đóng): đối lập exclude (loại trừ), cùng họ với conclude (kết luận), inclusive (trọn gói).',
  },
  inclusive: {
    primary: 'IN (vào trong) + CLUS (đóng/khép) + -IVE (tính từ) → bao gọn vào trong = bao gồm, trọn gói',
    alt: 'Đối lập: exclusive (độc quyền/loại trừ).',
  },
  disposal: {
    primary: 'DIS (tách ra/gạt đi) + POS (đặt, Latin disponere) + -AL (danh từ) → việc dọn bỏ/sắp đặt đi nơi khác = sự xử lý, thải bỏ',
    alt: 'Cụm hay gặp: at your disposal (sẵn sàng để bạn sử dụng), waste disposal (xử lý rác).',
  },
  disposable: {
    primary: 'DIS (tách ra/bỏ đi) + POS (đặt) + -ABLE (có thể) → dùng xong bỏ đi được = dùng một lần',
    alt: 'Cùng gốc với dispose (xử lý/loại bỏ), disposal (sự thải bỏ).',
  },
  presenter: {
    primary: 'PRAE (trước) + ESSE/-SENS (có mặt, Latin praesentare) + -ER (người) → người đứng trước mọi người trình bày',
    alt: 'Cùng gốc với present (hiện diện/trình bày), presentation (bài thuyết trình).',
  },
  recognition: {
    primary: 'RE (lại) + COG/GNIT (biết, Latin recognoscere) + -ION (danh từ) → việc biết lại, thừa nhận = sự nhận ra, ghi nhận',
    alt: 'Cùng gốc COG (biết) với recognize (nhận ra), cognitive (nhận thức).',
  },
  timely: {
    primary: 'TIME (thời gian) + -LY (tính từ) → đúng thời điểm = kịp thời, đúng lúc',
    alt: 'Lưu ý: timely là TÍNH TỪ (không phải trạng từ), hay gặp trong cụm "in a timely manner".',
  },
  approval: {
    primary: 'AP/AD (tới) + PROV (kiểm chứng/tốt, Latin probare) + -AL (danh từ) → sự xác nhận là tốt/đạt = sự phê duyệt',
    alt: 'Đuôi -AL gắn vào động từ approve tạo thành DANH TỪ approval.',
  },
  counter: {
    primary: 'Từ Latin COMPUTARE (tính toán → Pháp comptoir = bàn tính tiền) → quầy giao dịch / quầy tính tiền',
    alt: 'Nghĩa khác: tiền tố Latin contra- (ngược lại/đối diện) → counterargument (phản biện).',
  },
  portal: {
    primary: 'Gốc Latin PORTA (cánh cổng) + -AL (danh từ) → cổng thông tin, lối vào',
    alt: 'Không nhầm với port (mang/chở) — porta nghĩa là cánh cổng/cửa vào.',
  },
  collaborative: {
    primary: 'COL (cùng nhau) + LABOR (lao động, Latin labor) + -ATIVE (tính từ) → cùng làm việc chung = mang tính hợp tác',
    alt: 'Cùng họ với collaborate (hợp tác), collaboration (sự cộng tác).',
  },
  'e-learning': {
    primary: 'E- (electronic = điện tử) + LEARNING (học tập) → học trực tuyến qua thiết bị điện tử',
    alt: 'Tiền tố e- trong từ hiện đại (e-mail, e-book, e-learning) viết tắt của electronic, khác gốc Latin e-/ex- (ra ngoài).',
  },
  tender: {
    primary: 'Nghĩa tính từ ("mềm"): gốc Latin TENER (mềm mại, dịu dàng). Nghĩa động từ ("nộp thầu/chào"): Latin TENDERE (chìa ra, đưa ra).',
    alt: 'Phân biệt theo từ loại: tender steak (bít tết mềm) vs. tender a resignation (nộp đơn từ chức).',
  },
  patient: {
    primary: 'Gốc Latin PATIENS (chịu đựng được) → kiên nhẫn (adj.) / người đang chịu bệnh = bệnh nhân (n.)',
    alt: 'Cùng họ với patience (sự kiên nhẫn), inpatient (nội trú), outpatient (ngoại trú).',
  },
  'check-in': {
    primary: 'CHECK (kiểm tra/đánh dấu) + IN (vào trong) → xác nhận vào trong (chuyến bay/khách sạn/sự kiện) = làm thủ tục nhận',
    alt: 'Đối lập: check-out (kiểm tra và rời ra ngoài = trả phòng/thanh toán).',
  },
  'check-out': {
    primary: 'CHECK (kiểm tra) + OUT (ra ngoài) → kiểm tra hoàn tất trước khi rời đi = trả phòng / quầy thanh toán',
    alt: 'Đối lập: check-in (làm thủ tục vào).',
  },
  'walk-in': {
    primary: 'WALK (đi bộ) + IN (vào trong) → tự bước vào không cần đặt hẹn trước = khách vãng lai / đến trực tiếp',
    alt: 'Hay gặp: walk-in clinic (phòng khám không cần đặt lịch), walk-in customer.',
  },
  'move-in': {
    primary: 'MOVE (di chuyển) + IN (vào trong) → chuyển đồ vào nhà/văn phòng mới = dọn vào',
    alt: 'Đối lập: move-out (dọn ra).',
  },
  'built-in': {
    primary: 'BUILT (xây dựng/lắp đặt) + IN (bên trong) → lắp sẵn ngay bên trong sản phẩm = tích hợp sẵn',
    alt: 'Đồng nghĩa gần: integrated (được tích hợp).',
  },
  'in-stock': {
    primary: 'IN (bên trong) + STOCK (kho hàng) → đang còn sẵn trong kho = còn hàng',
    alt: 'Đối lập: out-of-stock (hết hàng).',
  },
  'out-of-stock': {
    primary: 'OUT OF (ra ngoài/hết) + STOCK (kho hàng) → không còn trong kho = hết hàng',
    alt: 'Đối lập: in-stock (còn hàng).',
  },
  'in-network': {
    primary: 'IN (bên trong) + NETWORK (mạng lưới) → nằm trong mạng lưới (bảo hiểm/đối tác) được liên kết',
    alt: 'Đối lập: out-of-network (ngoài mạng lưới).',
  },
  'out-of-network': {
    primary: 'OUT OF (bên ngoài) + NETWORK (mạng lưới) → nằm ngoài mạng lưới liên kết',
    alt: 'Đối lập: in-network (trong mạng lưới).',
  },
  'worn-out': {
    primary: 'WORN (mài mòn, quá khứ phân từ của wear) + OUT (hết hẳn) → mòn đến kiệt không dùng được nữa = hư mòn / kiệt sức',
    alt: 'Thường mô tả thiết bị cũ mòn hoặc người quá mệt mỏi.',
  },
  declare: {
    primary: 'DE (hoàn toàn) + CLAR (rõ ràng, Latin clarus) → làm sáng tỏ công khai = tuyên bố, khai báo',
    alt: 'Cùng gốc với clear, clarify, declaration.',
  },
  declaration: {
    primary: 'DE (hoàn toàn) + CLAR (rõ ràng) + -ATION (danh từ) → lời làm rõ công khai = tuyên bố, tờ khai',
    alt: 'Gốc động từ: declare (tuyên bố, khai báo).',
  },
  describe: {
    primary: 'DE (xuống / ghi lại) + SCRIB (viết, Latin scribere) → chép xuống rõ ràng = miêu tả, mô tả',
    alt: 'Cùng họ với script, prescribe, subscribe, manuscript.',
  },
  define: {
    primary: 'DE (hoàn toàn / xuống) + FIN (ranh giới, Latin finis) → vạch rõ ranh giới ý nghĩa = định nghĩa, xác định',
    alt: 'Cùng họ với final, finish, definite.',
  },
  designate: {
    primary: 'DE (ra / hoàn toàn) + SIGN (dấu hiệu, Latin signum) + -ATE → đánh dấu rõ để chọn = chỉ định, bổ nhiệm',
    alt: 'Cùng họ với sign, signature, significant.',
  },
  deserve: {
    primary: 'DE (hoàn toàn) + SERV (phục vụ, Latin servire) → phục vụ trọn vẹn để nhận lại = xứng đáng',
    alt: 'Từ gốc Latin deservire (tận tụy phục vụ nên đáng được hưởng).',
  },
  devise: {
    primary: 'DE (phân / tách) + VIS (chia, Latin dividere ← diviser) → sắp xếp, hoạch định = nghĩ ra, sáng chế',
    alt: 'Lưu ý: gốc Pháp cổ deviser (phân chia, sắp đặt), khác với vis- (nhìn).',
  },
  displace: {
    primary: 'DIS (rời khỏi / tách ra) + PLACE (vị trí) → đẩy rời khỏi vị trí cũ = làm dời chỗ, thay thế',
    alt: 'Danh từ: displacement (sự di dời, sự thay thế).',
  },
  dislike: {
    primary: 'DIS (không) + LIKE (thích) → không thích, ác cảm',
    alt: 'Phân biệt với unlike (khác với, không giống).',
  },
};

// === Rule-based Morpheme Lists (for words outside curated map) ===

interface AffixRule {
  affix: string;
  label: string;
  meaning: string;
  minStem?: number;
  guard?: (word: string, stem: string) => boolean;
}

const PREFIX_RULES: AffixRule[] = [
  { affix: 'counter', label: 'COUNTER', meaning: 'đối ứng / ngược', minStem: 3 },
  { affix: 'circum', label: 'CIRCUM', meaning: 'xung quanh', minStem: 3 },
  { affix: 'under', label: 'UNDER', meaning: 'dưới mức', minStem: 3 },
  { affix: 'trans', label: 'TRANS', meaning: 'chuyển qua', minStem: 3 },
  { affix: 'super', label: 'SUPER', meaning: 'trên / vượt trội', minStem: 3 },
  { affix: 'multi', label: 'MULTI', meaning: 'nhiều', minStem: 3 },
  { affix: 'micro', label: 'MICRO', meaning: 'siêu nhỏ', minStem: 3 },
  { affix: 'inter', label: 'INTER', meaning: 'lẫn nhau / giữa', minStem: 3 },
  { affix: 'extra', label: 'EXTRA', meaning: 'ngoài / thêm', minStem: 3 },
  { affix: 'contra', label: 'CONTRA', meaning: 'ngược lại', minStem: 3 },
  { affix: 'tele', label: 'TELE', meaning: 'từ xa', minStem: 3 },
  { affix: 'semi', label: 'SEMI', meaning: 'một nửa', minStem: 3, guard: (w) => !['seminar', 'seminary', 'semicolon'].includes(w) },
  { affix: 'post', label: 'POST', meaning: 'sau', minStem: 3 },
  { affix: 'over', label: 'OVER', meaning: 'quá mức', minStem: 3 },
  { affix: 'auto', label: 'AUTO', meaning: 'tự động', minStem: 3 },
  { affix: 'anti', label: 'ANTI', meaning: 'chống lại', minStem: 3 },
  { affix: 'fore', label: 'FORE', meaning: 'trước', minStem: 3 },
  { affix: 'ambi', label: 'AMBI', meaning: 'xung quanh / hai bên', minStem: 3 },
  { affix: 'bene', label: 'BENE', meaning: 'tốt đẹp', minStem: 3 },
  { affix: 'equi', label: 'EQUI', meaning: 'bằng nhau', minStem: 3 },
  { affix: 'non', label: 'NON', meaning: 'không', minStem: 3 },
  { affix: 'mis', label: 'MIS', meaning: 'sai', minStem: 3 },
  { affix: 'mal', label: 'MAL', meaning: 'xấu / lỗi', minStem: 3 },
  { affix: 'per', label: 'PER', meaning: 'xuyên qua / hoàn toàn', minStem: 3, guard: (w) => !['person', 'period', 'peril'].includes(w) },
  { affix: 'sub', label: 'SUB', meaning: 'dưới / phụ', minStem: 3 },
  { affix: 'suc', label: 'SUC', meaning: 'dưới / tiếp nối', minStem: 4, guard: (_w, s) => s.startsWith('c') },
  { affix: 'suf', label: 'SUF', meaning: 'dưới / đủ', minStem: 4, guard: (_w, s) => s.startsWith('f') },
  { affix: 'sup', label: 'SUP', meaning: 'dưới / nâng đỡ', minStem: 4, guard: (_w, s) => s.startsWith('p') },
  { affix: 'sus', label: 'SUS', meaning: 'dưới / nâng lên', minStem: 3, guard: (_w, s) => /^[cpt]/.test(s) },
  { affix: 'sur', label: 'SUR', meaning: 'trên / vượt', minStem: 4, guard: (w) => !['sure', 'surf', 'surge'].includes(w) },
  { affix: 'pre', label: 'PRE', meaning: 'trước', minStem: 3, guard: (w) => !['pretty', 'press', 'pressure'].includes(w) },
  { affix: 'pro', label: 'PRO', meaning: 'về phía trước / ủng hộ', minStem: 3, guard: (w) => !['problem', 'proper', 'proud'].includes(w) },
  { affix: 'out', label: 'OUT', meaning: 'vượt hơn', minStem: 3 },
  { affix: 'dis', label: 'DIS', meaning: 'tách ra / không', minStem: 3, guard: (w) => !['dish', 'disk', 'disc', 'discuss', 'discussion', 'distance', 'disaster'].includes(w) },
  { affix: 'dif', label: 'DIF', meaning: 'tách ra / khác', minStem: 4, guard: (_w, s) => s.startsWith('f') },
  { affix: 'con', label: 'CON', meaning: 'cùng nhau', minStem: 3, guard: (w) => !['cone', 'icon', 'control'].includes(w) },
  { affix: 'com', label: 'COM', meaning: 'cùng nhau', minStem: 3, guard: (w) => !['come', 'comb', 'common', 'comedy', 'comment'].includes(w) },
  { affix: 'col', label: 'COL', meaning: 'cùng nhau', minStem: 4, guard: (_w, s) => s.startsWith('l') },
  { affix: 'cor', label: 'COR', meaning: 'cùng nhau', minStem: 4, guard: (_w, s) => s.startsWith('r') },
  { affix: 'syn', label: 'SYN', meaning: 'đồng bộ', minStem: 3 },
  { affix: 'sym', label: 'SYM', meaning: 'cùng', minStem: 3 },
  { affix: 'uni', label: 'UNI', meaning: 'một', minStem: 4, guard: (w) => !['unit', 'union', 'unique', 'united'].includes(w) },
  { affix: 'tri', label: 'TRI', meaning: 'ba', minStem: 3, guard: (w) => !['trip', 'trim', 'trial', 'trick', 'tribute'].includes(w) },
  { affix: 'bi', label: 'BI', meaning: 'hai', minStem: 5, guard: (w) => /^(bi)(annual|weekly|monthly|lateral|lingual|cycle|en|sect)/.test(w) },
  { affix: 're', label: 'RE', meaning: 'lại / trở lại', minStem: 4, guard: (w) => !['read', 'real', 'rent', 'rest', 'reach', 'ready', 'reason', 'recent', 'record', 'region', 'result', 'retail', 'reward'].includes(w) },
  { affix: 'de', label: 'DE', meaning: 'giảm / bỏ đi', minStem: 4, guard: (w) => !['deal', 'dear', 'deep', 'desk', 'debt', 'deck', 'detail', 'degree', 'design', 'desire', 'device'].includes(w) },
  { affix: 'un', label: 'UN', meaning: 'không', minStem: 3, guard: (w) => !['unit', 'under', 'uncle', 'until', 'union', 'unique', 'united'].includes(w) },
  { affix: 'in', label: 'IN', meaning: 'không / vào trong', minStem: 4, guard: (w) => !['inch', 'info', 'into', 'index', 'input', 'inner', 'inside', 'income', 'indeed', 'injury', 'island', 'issue'].includes(w) },
  { affix: 'im', label: 'IM', meaning: 'không / vào trong', minStem: 3, guard: (w, s) => /^[bmp]/.test(s) && !['image'].includes(w) },
  { affix: 'il', label: 'IL', meaning: 'không / vào trong', minStem: 4, guard: (_w, s) => s.startsWith('l') },
  { affix: 'ir', label: 'IR', meaning: 'không / vào trong', minStem: 4, guard: (_w, s) => s.startsWith('r') },
  { affix: 'ad', label: 'AD', meaning: 'hướng tới / thêm vào', minStem: 4, guard: (w) => !['adult', 'advice', 'advise', 'advance'].includes(w) },
  { affix: 'ac', label: 'AC', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => /^[cq]/.test(s) },
  { affix: 'af', label: 'AF', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('f') },
  { affix: 'ag', label: 'AG', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('g') },
  { affix: 'al', label: 'AL', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('l') },
  { affix: 'ap', label: 'AP', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('p') },
  { affix: 'ar', label: 'AR', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('r') },
  { affix: 'as', label: 'AS', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('s') },
  { affix: 'at', label: 'AT', meaning: 'hướng tới', minStem: 4, guard: (_w, s) => s.startsWith('t') },
  { affix: 'ob', label: 'OB', meaning: 'hướng tới / chống lại', minStem: 4, guard: (w) => !['object'].includes(w) },
  { affix: 'op', label: 'OP', meaning: 'đối diện / chống', minStem: 4, guard: (_w, s) => s.startsWith('p') },
  { affix: 'oc', label: 'OC', meaning: 'hướng tới / chống', minStem: 4, guard: (_w, s) => s.startsWith('c') },
  { affix: 'ef', label: 'EF', meaning: 'ra ngoài / hoàn thành', minStem: 4, guard: (_w, s) => s.startsWith('f') },
  { affix: 'en', label: 'EN', meaning: 'làm cho', minStem: 4, guard: (w) => !['enjoy', 'enter', 'entry', 'enemy'].includes(w) },
  { affix: 'em', label: 'EM', meaning: 'làm cho', minStem: 4, guard: (_w, s) => /^[bp]/.test(s) },
  { affix: 'ex', label: 'EX', meaning: 'ra ngoài', minStem: 4, guard: (w) => !['exam', 'exit', 'extra'].includes(w) },
  { affix: 'e', label: 'E', meaning: 'ra ngoài', minStem: 4, guard: (_w, s) => /^[dlmnrv]/.test(s) },
  { affix: 'ab', label: 'AB', meaning: 'tách rời / tránh xa', minStem: 4, guard: (w) => !['able', 'about', 'above'].includes(w) },
  { affix: 'se', label: 'SE', meaning: 'tách riêng', minStem: 4, guard: (w) => !['seat', 'sell', 'send', 'sense', 'serve', 'seven', 'several'].includes(w) },
  { affix: 'co', label: 'CO', meaning: 'cùng', minStem: 4, guard: (w) => /^(co-?|co)(work|op|ord|exist|found|author|sign|host|own|pay|star|pilot|habit|incid)/.test(w) },
];

const SUFFIX_RULES: AffixRule[] = [
  { affix: 'ization', label: '-IZATION', meaning: 'sự hóa thành (N)', minStem: 3 },
  { affix: 'isation', label: '-ISATION', meaning: 'sự hóa thành (N)', minStem: 3 },
  { affix: 'ability', label: '-ABILITY', meaning: 'khả năng (N)', minStem: 3 },
  { affix: 'ibility', label: '-IBILITY', meaning: 'khả năng (N)', minStem: 3 },
  { affix: 'ential', label: '-ENTIAL', meaning: 'thuộc về (Adj)', minStem: 3 },
  { affix: 'antial', label: '-ANTIAL', meaning: 'thuộc về (Adj)', minStem: 3 },
  { affix: 'ation', label: '-ATION', meaning: 'danh từ', minStem: 3 },
  { affix: 'ition', label: '-ITION', meaning: 'danh từ', minStem: 3 },
  { affix: 'ution', label: '-UTION', meaning: 'danh từ', minStem: 3 },
  { affix: 'ative', label: '-ATIVE', meaning: 'tính từ', minStem: 3 },
  { affix: 'itive', label: '-ITIVE', meaning: 'tính từ', minStem: 3 },
  { affix: 'ology', label: '-OLOGY', meaning: 'ngành học', minStem: 3 },
  { affix: 'ment', label: '-MENT', meaning: 'danh từ', minStem: 3 },
  { affix: 'ness', label: '-NESS', meaning: 'danh từ', minStem: 3 },
  { affix: 'tion', label: '-TION', meaning: 'danh từ', minStem: 3 },
  { affix: 'sion', label: '-SION', meaning: 'danh từ', minStem: 3 },
  { affix: 'ience', label: '-IENCE', meaning: 'danh từ', minStem: 3 },
  { affix: 'iance', label: '-IANCE', meaning: 'danh từ', minStem: 3 },
  { affix: 'ance', label: '-ANCE', meaning: 'danh từ', minStem: 3 },
  { affix: 'ence', label: '-ENCE', meaning: 'danh từ', minStem: 3 },
  { affix: 'ancy', label: '-ANCY', meaning: 'danh từ', minStem: 3 },
  { affix: 'ency', label: '-ENCY', meaning: 'danh từ', minStem: 3 },
  { affix: 'able', label: '-ABLE', meaning: 'có thể', minStem: 3 },
  { affix: 'ible', label: '-IBLE', meaning: 'có thể', minStem: 3 },
  { affix: 'less', label: '-LESS', meaning: 'không có', minStem: 3 },
  { affix: 'ship', label: '-SHIP', meaning: 'tư cách', minStem: 3 },
  { affix: 'hood', label: '-HOOD', meaning: 'trạng thái', minStem: 3 },
  { affix: 'ical', label: '-ICAL', meaning: 'tính từ', minStem: 3 },
  { affix: 'ious', label: '-IOUS', meaning: 'đầy / tính từ', minStem: 3 },
  { affix: 'eous', label: '-EOUS', meaning: 'tính từ', minStem: 3 },
  { affix: 'ward', label: '-WARD', meaning: 'hướng về', minStem: 3 },
  { affix: 'wise', label: '-WISE', meaning: 'theo kiểu', minStem: 3 },
  { affix: 'tive', label: '-TIVE', meaning: 'tính từ', minStem: 3 },
  { affix: 'ive', label: '-IVE', meaning: 'tính từ', minStem: 3, guard: (w) => !['five', 'give', 'live', 'drive'].includes(w) },
  { affix: 'ful', label: '-FUL', meaning: 'đầy', minStem: 3 },
  { affix: 'ous', label: '-OUS', meaning: 'đầy / tính từ', minStem: 3 },
  { affix: 'ize', label: '-IZE', meaning: 'làm cho', minStem: 3 },
  { affix: 'ise', label: '-ISE', meaning: 'làm cho', minStem: 3 },
  { affix: 'ify', label: '-IFY', meaning: 'làm cho', minStem: 3 },
  { affix: 'ity', label: '-ITY', meaning: 'danh từ', minStem: 3 },
  { affix: 'ist', label: '-IST', meaning: 'người làm', minStem: 3 },
  { affix: 'ism', label: '-ISM', meaning: 'chủ nghĩa', minStem: 3 },
  { affix: 'ary', label: '-ARY', meaning: 'tính/danh từ', minStem: 4 },
  { affix: 'ory', label: '-ORY', meaning: 'tính/danh từ', minStem: 4 },
  { affix: 'ure', label: '-URE', meaning: 'danh từ', minStem: 4, guard: (w) => !['sure', 'pure', 'cure'].includes(w) },
  { affix: 'age', label: '-AGE', meaning: 'danh từ', minStem: 4, guard: (w) => !['page', 'cage', 'rage', 'wage', 'stage'].includes(w) },
  { affix: 'ent', label: '-ENT', meaning: 'tính/danh từ', minStem: 3 },
  { affix: 'ant', label: '-ANT', meaning: 'tính/danh từ', minStem: 3 },
  { affix: 'ite', label: '-ITE', meaning: 'tính/danh từ', minStem: 4, guard: (w) => !['site', 'cite', 'bite', 'kite', 'quite', 'white', 'write'].includes(w) },
  { affix: 'ate', label: '-ATE', meaning: 'động/tính từ', minStem: 4, guard: (w) => !['date', 'gate', 'late', 'rate', 'state'].includes(w) },
  { affix: 'ial', label: '-IAL', meaning: 'tính từ', minStem: 3 },
  { affix: 'ual', label: '-UAL', meaning: 'tính từ', minStem: 3 },
  { affix: 'al', label: '-AL', meaning: 'tính từ', minStem: 4, guard: (w) => !['deal', 'goal', 'meal', 'real', 'trial'].includes(w) },
  { affix: 'ic', label: '-IC', meaning: 'tính từ', minStem: 4, guard: (w) => !['music', 'topic', 'public', 'basic'].includes(w) },
  { affix: 'ly', label: '-LY', meaning: 'trạng từ', minStem: 4, guard: (w) => !['only', 'early', 'reply', 'apply', 'supply', 'family'].includes(w) },
  { affix: 'er', label: '-ER', meaning: 'người/vật', minStem: 4, guard: (w) => !['ever', 'over', 'user', 'paper', 'water', 'order', 'offer', 'enter', 'after', 'other', 'never'].includes(w) },
  { affix: 'or', label: '-OR', meaning: 'người/vật', minStem: 4, guard: (w) => !['door', 'poor', 'floor', 'color', 'favor', 'labor', 'honor'].includes(w) },
  { affix: 'cy', label: '-CY', meaning: 'trạng thái (N)', minStem: 4 },
  { affix: 'ty', label: '-TY', meaning: 'tính chất (N)', minStem: 4, guard: (w) => !['city', 'duty', 'pity'].includes(w) },
];

const COMMON_STEMS: Record<string, string> = {
  part: 'một phần/một bên',
  fair: 'công bằng',
  honest: 'trung thực',
  polite: 'lịch sự',
  patient: 'kiên nhẫn',
  mature: 'trưởng thành',
  legal: 'hợp pháp',
  logical: 'hợp lý',
  equal: 'ngang bằng',
  direct: 'trực tiếp',
  active: 'năng động',
  appear: 'xuất hiện',
  agree: 'đồng ý',
  cover: 'che phủ',
  prove: 'chứng minh',
  move: 'di chuyển',
  care: 'quan tâm',
  harm: 'hại',
  use: 'dùng',
  help: 'giúp',
  hope: 'hy vọng',
  value: 'giá trị',
  valu: 'giá trị',
  cost: 'chi phí',
  pay: 'trả tiền',
  refund: 'hoàn tiền',
  predict: 'dự đoán',
  depend: 'phụ thuộc',
  accept: 'chấp nhận',
  comfort: 'thoải mái',
  profit: 'lợi nhuận',
  avail: 'có sẵn',
  rely: 'tin cậy',
  count: 'đếm',
  place: 'vị trí',
  order: 'thứ tự',
  work: 'làm việc',
  charge: 'tính phí',
  check: 'kiểm tra',
  clean: 'sạch',
  clear: 'rõ',
  close: 'đóng/gần',
  safe: 'an toàn',
  sure: 'chắc chắn',
  true: 'đúng',
  able: 'có thể',
  kind: 'tử tế',
  like: 'giống',
  lock: 'khóa',
  load: 'chất tải',
  mark: 'đánh dấu',
  need: 'cần',
  open: 'mở',
  own: 'sở hữu',
  pass: 'đi qua',
  plan: 'kế hoạch',
  play: 'chơi',
  point: 'điểm',
  print: 'in',
  read: 'đọc',
  right: 'đúng/quyền',
  rule: 'quy tắc',
  save: 'tiết kiệm',
  send: 'gửi',
  serve: 'phục vụ',
  set: 'đặt',
  show: 'hiển thị',
  side: 'bên',
  sign: 'ký/dấu',
  size: 'kích thước',
  start: 'bắt đầu',
  stay: 'ở lại',
  step: 'bước',
  stop: 'dừng',
  store: 'lưu trữ',
  suit: 'phù hợp',
  tax: 'thuế',
  test: 'kiểm tra',
  time: 'thời gian',
  turn: 'xoay',
  view: 'nhìn',
  visit: 'thăm',
  wait: 'chờ',
  way: 'cách',
  well: 'tốt',
  word: 'từ',
  write: 'viết',
  year: 'năm',
  formal: 'trang trọng',
  secure: 'an toàn',
  stable: 'ổn định',
  limit: 'giới hạn',
  happy: 'vui',
  happi: 'vui',
  bias: 'thành kiến',
  trust: 'tin tưởng',
  power: 'quyền lực',
  price: 'giá cả',
  reason: 'lý do',
  manage: 'quản lý',
  employ: 'thuê làm',
  assess: 'đánh giá',
  arrange: 'sắp xếp',
  confirm: 'xác nhận',
  approve: 'phê duyệt',
  improve: 'cải thiện',
  achieve: 'đạt được',
  perform: 'thể hiện',
  prepare: 'chuẩn bị',
  protect: 'bảo vệ',
  connect: 'kết nối',
  correct: 'chính xác',
  develop: 'phát triển',
  deliver: 'giao hàng',
  organize: 'tổ chức',
  operate: 'vận hành',
  compete: 'cạnh tranh',
  produce: 'sản xuất',
  support: 'hỗ trợ',
  comfortabl: 'thoải mái',
  reliabl: 'đáng tin',
  affordabl: 'giá vừa túi',
  construct: 'xây dựng',
  instruct: 'hướng dẫn',
  respect: 'tôn trọng',
  expect: 'mong đợi',
  balance: 'cân bằng',
  expense: 'chi phí',
  finance: 'tài chính',
  benefit: 'lợi ích',
  educat: 'giáo dục',
  communicat: 'giao tiếp',
};

interface RootRule {
  root: string;
  label: string;
  meaning: string;
  family: string;
}

const ROOT_RULES: RootRule[] = [
  { root: 'script', label: 'SCRIPT', meaning: 'viết', family: 'script, describe, subscribe' },
  { root: 'scrib', label: 'SCRIB', meaning: 'viết', family: 'describe, prescribe, subscribe' },
  { root: 'struct', label: 'STRUCT', meaning: 'xây dựng', family: 'structure, construct, instruct' },
  { root: 'spect', label: 'SPECT', meaning: 'nhìn', family: 'inspect, respect, spectator' },
  { root: 'tract', label: 'TRACT', meaning: 'kéo', family: 'attract, contract, extract' },
  { root: 'press', label: 'PRESS', meaning: 'ấn / ép', family: 'express, impress, compress' },
  { root: 'gress', label: 'GRESS', meaning: 'bước đi', family: 'progress, regress, congress' },
  { root: 'graph', label: 'GRAPH', meaning: 'viết / vẽ', family: 'autograph, paragraph, graphic' },
  { root: 'chron', label: 'CHRON', meaning: 'thời gian', family: 'chronic, synchronize, chronological' },
  { root: 'cred', label: 'CRED', meaning: 'tin tưởng', family: 'credit, credible, credential' },
  { root: 'dict', label: 'DICT', meaning: 'nói / chỉ', family: 'predict, dictate, contradict' },
  { root: 'duct', label: 'DUCT', meaning: 'dẫn dắt', family: 'conduct, product, instruct' },
  { root: 'fact', label: 'FACT', meaning: 'làm ra', family: 'factory, manufacture, artifact' },
  { root: 'fect', label: 'FECT', meaning: 'làm ra', family: 'affect, effect, perfect' },
  { root: 'form', label: 'FORM', meaning: 'hình dạng', family: 'inform, reform, uniform' },
  { root: 'ject', label: 'JECT', meaning: 'ném / đưa', family: 'project, reject, inject' },
  { root: 'port', label: 'PORT', meaning: 'mang / chở', family: 'export, import, transport' },
  { root: 'rupt', label: 'RUPT', meaning: 'phá vỡ', family: 'interrupt, disrupt, bankrupt' },
  { root: 'sect', label: 'SECT', meaning: 'cắt', family: 'section, intersect, bisect' },
  { root: 'sens', label: 'SENS', meaning: 'cảm nhận', family: 'sensitive, sensor, consensus' },
  { root: 'sent', label: 'SENT', meaning: 'cảm / ý kiến', family: 'consent, dissent, sentiment' },
  { root: 'serv', label: 'SERV', meaning: 'giữ / phục vụ', family: 'reserve, preserve, observe' },
  { root: 'sign', label: 'SIGN', meaning: 'dấu hiệu / ký', family: 'signal, assign, signature' },
  { root: 'sist', label: 'SIST', meaning: 'đứng vững', family: 'assist, consist, persist' },
  { root: 'solv', label: 'SOLV', meaning: 'tháo gỡ', family: 'solve, resolve, dissolve' },
  { root: 'spir', label: 'SPIR', meaning: 'hơi thở / tinh thần', family: 'inspire, expire, respire' },
  { root: 'stat', label: 'STAT', meaning: 'đứng / trạng thái', family: 'status, station, static' },
  { root: 'tain', label: 'TAIN', meaning: 'giữ chặt', family: 'maintain, retain, obtain' },
  { root: 'tend', label: 'TEND', meaning: 'kéo / hướng tới', family: 'extend, attend, intend' },
  { root: 'vers', label: 'VERS', meaning: 'xoay chuyển', family: 'reverse, version, versatile' },
  { root: 'vert', label: 'VERT', meaning: 'xoay chuyển', family: 'convert, divert, advertise' },
  { root: 'vent', label: 'VENT', meaning: 'đến', family: 'event, prevent, convention' },
  { root: 'aud', label: 'AUD', meaning: 'nghe', family: 'audio, audience, audible' },
  { root: 'bio', label: 'BIO', meaning: 'sự sống', family: 'biology, biography, antibiotic' },
  { root: 'cap', label: 'CAP', meaning: 'nắm / giữ', family: 'capture, capable, capacity' },
  { root: 'cept', label: 'CEPT', meaning: 'nhận', family: 'accept, except, concept' },
  { root: 'ced', label: 'CED', meaning: 'đi', family: 'proceed, exceed, precede' },
  { root: 'cess', label: 'CESS', meaning: 'đi', family: 'access, process, success' },
  { root: 'clar', label: 'CLAR', meaning: 'sáng rõ', family: 'clear, clarify, declare' },
  { root: 'clud', label: 'CLUD', meaning: 'đóng', family: 'include, exclude, conclude' },
  { root: 'clus', label: 'CLUS', meaning: 'đóng', family: 'conclusion, inclusive, exclusive' },
  { root: 'cur', label: 'CUR', meaning: 'chạy / chăm lo', family: 'current, recur, accurate' },
  { root: 'duc', label: 'DUC', meaning: 'dẫn dắt', family: 'reduce, produce, introduce' },
  { root: 'dur', label: 'DUR', meaning: 'kéo dài / bền', family: 'durable, duration, endure' },
  { root: 'equ', label: 'EQU', meaning: 'bằng nhau', family: 'equal, adequate, equivalent' },
  { root: 'fer', label: 'FER', meaning: 'mang / chuyển', family: 'transfer, confer, prefer' },
  { root: 'fin', label: 'FIN', meaning: 'kết thúc / giới hạn', family: 'final, finish, define' },
  { root: 'flex', label: 'FLEX', meaning: 'uốn cong', family: 'flexible, reflect, reflex' },
  { root: 'flu', label: 'FLU', meaning: 'chảy', family: 'fluent, fluid, influence' },
  { root: 'gen', label: 'GEN', meaning: 'tạo / sinh ra', family: 'generate, general, origin' },
  { root: 'loc', label: 'LOC', meaning: 'địa điểm', family: 'local, locate, allocate' },
  { root: 'log', label: 'LOG', meaning: 'lời nói / lý luận', family: 'logic, dialogue, catalog' },
  { root: 'man', label: 'MAN', meaning: 'bàn tay', family: 'manual, manage, manufacture' },
  { root: 'mit', label: 'MIT', meaning: 'gửi đi', family: 'submit, permit, transmit' },
  { root: 'mob', label: 'MOB', meaning: 'chuyển động', family: 'mobile, mobility, mobilize' },
  { root: 'mot', label: 'MOT', meaning: 'chuyển động', family: 'motion, promote, motivate' },
  { root: 'nov', label: 'NOV', meaning: 'mới', family: 'novel, renovate, innovate' },
  { root: 'ped', label: 'PED', meaning: 'bàn chân', family: 'pedal, expedite, pedestrian' },
  { root: 'pel', label: 'PEL', meaning: 'đẩy', family: 'propel, compel, expel' },
  { root: 'pon', label: 'PON', meaning: 'đặt', family: 'postpone, component, opponent' },
  { root: 'pos', label: 'POS', meaning: 'đặt', family: 'propose, deposit, expose' },
  { root: 'spec', label: 'SPEC', meaning: 'nhìn', family: 'specific, special, prospect' },
  { root: 'temp', label: 'TEMP', meaning: 'thời gian', family: 'temporary, tempo, contemporary' },
  { root: 'val', label: 'VAL', meaning: 'giá trị', family: 'value, valid, evaluate' },
  { root: 'vid', label: 'VID', meaning: 'nhìn thấy', family: 'video, evident, provide' },
  { root: 'vis', label: 'VIS', meaning: 'nhìn thấy', family: 'vision, visit, revise' },
  { root: 'voc', label: 'VOC', meaning: 'giọng nói / gọi', family: 'vocal, advocate, vocabulary' },
  { root: 'ann', label: 'ANN', meaning: 'năm', family: 'annual, anniversary, biannual' },
  { root: 'enn', label: 'ENN', meaning: 'năm', family: 'biennial, perennial, millennium' },
  { root: 'arch', label: 'ARCH', meaning: 'đầu / cai quản', family: 'architect, hierarchy, monarch' },
  { root: 'bene', label: 'BENE', meaning: 'tốt đẹp', family: 'benefit, beneficial, benevolent' },
  { root: 'brev', label: 'BREV', meaning: 'ngắn', family: 'brief, abbreviate, brevity' },
  { root: 'cent', label: 'CENT', meaning: 'một trăm', family: 'percent, century, centigrade' },
  { root: 'cide', label: 'CIDE', meaning: 'cắt / giết', family: 'decide, precise, coincide' },
  { root: 'circ', label: 'CIRC', meaning: 'vòng tròn', family: 'circle, circulate, circumstance' },
  { root: 'clin', label: 'CLIN', meaning: 'nghiêng / ngả', family: 'decline, incline, clinic' },
  { root: 'cord', label: 'CORD', meaning: 'trái tim', family: 'record, accord, cordial' },
  { root: 'corp', label: 'CORP', meaning: 'cơ thể / tập đoàn', family: 'corporation, incorporate, corporate' },
  { root: 'cycl', label: 'CYCL', meaning: 'vòng / chu kỳ', family: 'cycle, recycle, encyclopedia' },
  { root: 'dem', label: 'DEM', meaning: 'nhân dân', family: 'democracy, epidemic, demographic' },
  { root: 'doc', label: 'DOC', meaning: 'dạy / chứng minh', family: 'document, doctor, doctrine' },
  { root: 'dom', label: 'DOM', meaning: 'nhà / thống trị', family: 'domestic, domain, dominate' },
  { root: 'fid', label: 'FID', meaning: 'tin tưởng', family: 'confident, confidential, fidelity' },
  { root: 'flect', label: 'FLECT', meaning: 'uốn cong / phản', family: 'reflect, deflect, inflection' },
  { root: 'fort', label: 'FORT', meaning: 'mạnh mẽ', family: 'effort, comfort, reinforce' },
  { root: 'fract', label: 'FRACT', meaning: 'vỡ / gãy', family: 'fraction, fracture, infrastructure' },
  { root: 'frag', label: 'FRAG', meaning: 'vỡ / gãy', family: 'fragile, fragment, fragmentation' },
  { root: 'fund', label: 'FUND', meaning: 'nền tảng / đáy', family: 'refund, fundamental, fund' },
  { root: 'geo', label: 'GEO', meaning: 'trái đất', family: 'geography, geology, geopolitical' },
  { root: 'grad', label: 'GRAD', meaning: 'bước / bậc', family: 'grade, gradual, upgrade' },
  { root: 'grav', label: 'GRAV', meaning: 'nặng / nghiêm', family: 'gravity, aggravate, grave' },
  { root: 'greg', label: 'GREG', meaning: 'bầy / nhóm', family: 'aggregate, segregate, congregation' },
  { root: 'habit', label: 'HABIT', meaning: 'giữ / cư trú', family: 'habit, inhabit, rehabilitate' },
  { root: 'hibit', label: 'HIBIT', meaning: 'giữ / đưa ra', family: 'exhibit, prohibit, inhibit' },
  { root: 'hydr', label: 'HYDR', meaning: 'nước', family: 'hydrate, hydroelectric, dehydrate' },
  { root: 'init', label: 'INIT', meaning: 'bắt đầu', family: 'initial, initiative, initiate' },
  { root: 'jud', label: 'JUD', meaning: 'phán xét', family: 'judge, judgment, prejudice' },
  { root: 'jur', label: 'JUR', meaning: 'luật / công lý', family: 'jury, jurisdiction, injure' },
  { root: 'labor', label: 'LABOR', meaning: 'lao động', family: 'labor, collaborate, elaborate' },
  { root: 'lat', label: 'LAT', meaning: 'mang / bên', family: 'translate, relate, bilateral' },
  { root: 'leg', label: 'LEG', meaning: 'luật / chọn', family: 'legal, delegate, legislation' },
  { root: 'lev', label: 'LEV', meaning: 'nhẹ / nâng lên', family: 'elevate, relevant, alleviate' },
  { root: 'liber', label: 'LIBER', meaning: 'tự do', family: 'liberty, liberal, deliberate' },
  { root: 'lig', label: 'LIG', meaning: 'buộc / chọn', family: 'oblige, obligation, eligible' },
  { root: 'luc', label: 'LUC', meaning: 'ánh sáng / rõ', family: 'lucid, reluctant, illuminate' },
  { root: 'lum', label: 'LUM', meaning: 'ánh sáng', family: 'illuminate, luminous, aluminum' },
  { root: 'magn', label: 'MAGN', meaning: 'lớn lao', family: 'magnify, magnificent, magnitude' },
  { root: 'mand', label: 'MAND', meaning: 'ra lệnh / giao', family: 'mandatory, command, demand' },
  { root: 'med', label: 'MED', meaning: 'ở giữa', family: 'medium, immediate, mediate' },
  { root: 'mem', label: 'MEM', meaning: 'nhớ', family: 'memory, memo, commemorate' },
  { root: 'merc', label: 'MERC', meaning: 'buôn bán', family: 'commercial, merchandise, merchant' },
  { root: 'migr', label: 'MIGR', meaning: 'di cư / di chuyển', family: 'migrate, immigrate, emigrate' },
  { root: 'min', label: 'MIN', meaning: 'nhỏ / giảm', family: 'minimum, minimize, prominent' },
  { root: 'miss', label: 'MISS', meaning: 'gửi / thả', family: 'mission, permission, dismiss' },
  { root: 'mod', label: 'MOD', meaning: 'mức độ / khuôn', family: 'modify, moderate, accommodate' },
  { root: 'morph', label: 'MORPH', meaning: 'hình dạng', family: 'transform, morphology, amorphous' },
  { root: 'mort', label: 'MORT', meaning: 'chết / hạn', family: 'mortgage, mortal, immortal' },
  { root: 'mut', label: 'MUT', meaning: 'thay đổi', family: 'commute, mutual, immutable' },
  { root: 'nat', label: 'NAT', meaning: 'sinh ra / bản chất', family: 'native, nation, international' },
  { root: 'neg', label: 'NEG', meaning: 'phủ nhận / không', family: 'negative, negotiate, neglect' },
  { root: 'nom', label: 'NOM', meaning: 'tên / quy luật', family: 'nominate, economy, anonymous' },
  { root: 'not', label: 'NOT', meaning: 'biết / ghi chú', family: 'notify, notice, notable' },
  { root: 'nounc', label: 'NOUNC', meaning: 'báo / nói', family: 'announce, pronounce, denounce' },
  { root: 'numer', label: 'NUMER', meaning: 'số lượng', family: 'number, numerous, enumerate' },
  { root: 'oper', label: 'OPER', meaning: 'làm việc / vận hành', family: 'operate, cooperate, operation' },
  { root: 'opt', label: 'OPT', meaning: 'chọn / tốt nhất', family: 'option, optimal, optimize' },
  { root: 'ord', label: 'ORD', meaning: 'thứ tự / sắp xếp', family: 'order, coordinate, ordinary' },
  { root: 'path', label: 'PATH', meaning: 'cảm xúc / chịu', family: 'empathy, sympathy, pathetic' },
  { root: 'pend', label: 'PEND', meaning: 'treo / cân / trả', family: 'depend, suspend, pending' },
  { root: 'pens', label: 'PENS', meaning: 'cân / chi trả', family: 'expense, compensate, indispensable' },
  { root: 'phil', label: 'PHIL', meaning: 'yêu thích', family: 'philosophy, philanthropist, bibliophile' },
  { root: 'phon', label: 'PHON', meaning: 'âm thanh', family: 'phone, microphone, symphony' },
  { root: 'photo', label: 'PHOTO', meaning: 'ánh sáng', family: 'photo, photocopy, photography' },
  { root: 'plic', label: 'PLIC', meaning: 'gấp / áp dụng', family: 'duplicate, complicated, applicant' },
  { root: 'ply', label: 'PLY', meaning: 'gấp / dùng', family: 'apply, comply, supply' },
  { root: 'poly', label: 'POLY', meaning: 'nhiều', family: 'policy, polygon, monopoly' },
  { root: 'pop', label: 'POP', meaning: 'dân chúng', family: 'popular, population, populate' },
  { root: 'prob', label: 'PROB', meaning: 'thử / chứng minh', family: 'probable, approve, probe' },
  { root: 'prov', label: 'PROV', meaning: 'thử / chứng minh', family: 'prove, approve, improve' },
  { root: 'psych', label: 'PSYCH', meaning: 'tâm trí / tinh thần', family: 'psychology, psychological' },
  { root: 'puls', label: 'PULS', meaning: 'đẩy / đập', family: 'impulse, compulsory, pulse' },
  { root: 'punct', label: 'PUNCT', meaning: 'chấm / điểm', family: 'punctual, punctuation, pinpoint' },
  { root: 'put', label: 'PUT', meaning: 'tính / nghĩ', family: 'reputation, compute, dispute' },
  { root: 'quest', label: 'QUEST', meaning: 'hỏi / tìm kiếm', family: 'request, question, conquest' },
  { root: 'quir', label: 'QUIR', meaning: 'hỏi / tìm kiếm', family: 'inquire, require, acquire' },
  { root: 'rect', label: 'RECT', meaning: 'thẳng / đúng', family: 'direct, correct, rectangle' },
  { root: 'reg', label: 'REG', meaning: 'quy tắc / điều hành', family: 'regular, regulate, register' },
  { root: 'rog', label: 'ROG', meaning: 'hỏi / đòi', family: 'interrogate, arrogant, prerogative' },
  { root: 'sat', label: 'SAT', meaning: 'đủ / hài lòng', family: 'satisfy, satisfactory, saturate' },
  { root: 'sci', label: 'SCI', meaning: 'biết / kiến thức', family: 'science, conscious, efficient' },
  { root: 'scope', label: 'SCOPE', meaning: 'quan sát / phạm vi', family: 'telescope, microscope, scope' },
  { root: 'secut', label: 'SECUT', meaning: 'theo sau', family: 'consecutive, executive, prosecute' },
  { root: 'sed', label: 'SED', meaning: 'ngồi', family: 'sediment, sedentary, supersede' },
  { root: 'sequ', label: 'SEQU', meaning: 'theo sau', family: 'sequence, subsequent, consequence' },
  { root: 'sess', label: 'SESS', meaning: 'ngồi', family: 'session, assess, possess' },
  { root: 'simil', label: 'SIMIL', meaning: 'giống nhau', family: 'similar, assimilate, similarity' },
  { root: 'simul', label: 'SIMUL', meaning: 'cùng lúc', family: 'simultaneous, simulate, simulation' },
  { root: 'soci', label: 'SOCI', meaning: 'bạn / xã hội', family: 'social, associate, society' },
  { root: 'sol', label: 'SOL', meaning: 'một mình / mặt trời', family: 'sole, solitary, solar' },
  { root: 'son', label: 'SON', meaning: 'âm thanh', family: 'sound, resonate, consonant' },
  { root: 'spec', label: 'SPEC', meaning: 'nhìn', family: 'specific, special, prospect' },
  { root: 'spic', label: 'SPIC', meaning: 'nhìn', family: 'suspicious, conspicuous, despicable' },
  { root: 'spond', label: 'SPOND', meaning: 'đáp lại / hứa', family: 'respond, sponsor, correspond' },
  { root: 'stant', label: 'STANT', meaning: 'đứng', family: 'constant, instant, substantial' },
  { root: 'strict', label: 'STRICT', meaning: 'siết chặt', family: 'strict, restrict, district' },
  { root: 'string', label: 'STRING', meaning: 'siết chặt', family: 'stringent, restrain, constrain' },
  { root: 'sum', label: 'SUM', meaning: 'tổng / lấy', family: 'assume, consume, summary' },
  { root: 'tact', label: 'TACT', meaning: 'chạm vào', family: 'contact, intact, tactical' },
  { root: 'tang', label: 'TANG', meaning: 'chạm vào', family: 'tangible, intangible, tangent' },
  { root: 'ten', label: 'TEN', meaning: 'giữ', family: 'tenant, tenure, maintenance' },
  { root: 'tens', label: 'TENS', meaning: 'kéo căng', family: 'tension, intensive, extension' },
  { root: 'term', label: 'TERM', meaning: 'giới hạn / kỳ hạn', family: 'terminate, determine, term' },
  { root: 'terr', label: 'TERR', meaning: 'đất / vùng', family: 'territory, terrain, terrace' },
  { root: 'test', label: 'TEST', meaning: 'làm chứng', family: 'attest, contest, testimony' },
  { root: 'text', label: 'TEXT', meaning: 'dệt / văn bản', family: 'context, textile, texture' },
  { root: 'therm', label: 'THERM', meaning: 'nhiệt', family: 'thermal, thermometer, thermostat' },
  { root: 'tort', label: 'TORT', meaning: 'xoắn / vặn', family: 'distort, resort, retort' },
  { root: 'tribut', label: 'TRIBUT', meaning: 'trao / đóng góp', family: 'contribute, distribute, attribute' },
  { root: 'turb', label: 'TURB', meaning: 'khuấy động / rối', family: 'disturb, turbulent, perturb' },
  { root: 'urb', label: 'URB', meaning: 'đô thị / thành phố', family: 'urban, suburb, suburban' },
  { root: 'vac', label: 'VAC', meaning: 'trống rỗng', family: 'vacant, vacation, evacuate' },
  { root: 'vad', label: 'VAD', meaning: 'đi vào / qua', family: 'invade, evade, pervade' },
  { root: 'ven', label: 'VEN', meaning: 'đến', family: 'venue, convenient, revenue' },
  { root: 'ver', label: 'VER', meaning: 'sự thật / đúng', family: 'verify, verdict, very' },
  { root: 'via', label: 'VIA', meaning: 'con đường', family: 'via, obvious, deviate' },
  { root: 'vict', label: 'VICT', meaning: 'chiến thắng', family: 'victory, convict, eviction' },
  { root: 'vinc', label: 'VINC', meaning: 'thuyết phục / thắng', family: 'convince, invincible, province' },
  { root: 'vit', label: 'VIT', meaning: 'sự sống', family: 'vital, vitamin, revitalize' },
  { root: 'viv', label: 'VIV', meaning: 'sống', family: 'survive, vivid, revive' },
  { root: 'vol', label: 'VOL', meaning: 'ý muốn / bay', family: 'volunteer, voluntary, evolve' },
  { root: 'volv', label: 'VOLV', meaning: 'cuộn / xoay', family: 'involve, resolve, evolve' },
  // Extended TOEIC & Academic Latin/Greek roots
  { root: 'commod', label: 'COMMOD', meaning: 'thuận tiện / vừa vặn', family: 'accommodate, commodity, commodious' },
  { root: 'vulner', label: 'VULNER', meaning: 'tổn thương', family: 'vulnerable, vulnerability, invulnerable' },
  { root: 'burs', label: 'BURS', meaning: 'túi tiền / ngân quỹ', family: 'reimburse, reimbursement, disburse' },
  { root: 'quis', label: 'QUIS', meaning: 'tìm / hỏi', family: 'prerequisite, acquire, exquisite' },
  { root: 'crep', label: 'CREP', meaning: 'nứt / khác biệt', family: 'discrepancy, discrepant, decrepit' },
  { root: 'ple', label: 'PLE', meaning: 'lấp đầy / hoàn thành', family: 'comply, complete, complement, implement' },
  { root: 'plet', label: 'PLET', meaning: 'lấp đầy / hoàn thành', family: 'complete, deplete, obsolete' },
  { root: 'plen', label: 'PLEN', meaning: 'đầy đủ', family: 'plenty, replenish, plenary' },
  { root: 'stitu', label: 'STITU', meaning: 'thiết lập / đặt', family: 'institute, substitute, constitute' },
  { root: 'statu', label: 'STATU', meaning: 'đặt / quy định', family: 'statute, statue, statutory' },
  { root: 'cip', label: 'CIP', meaning: 'nắm / nhận', family: 'anticipate, participate, recipient' },
  { root: 'ag', label: 'AG', meaning: 'làm / hành động', family: 'agent, agenda, agile' },
  { root: 'act', label: 'ACT', meaning: 'hành động', family: 'action, transact, interact' },
  { root: 'cid', label: 'CID', meaning: 'rơi / xảy ra', family: 'coincide, incident, accident' },
  { root: 'cas', label: 'CAS', meaning: 'rơi / tình huống', family: 'occasion, casual, cascade' },
  { root: 'fici', label: 'FICI', meaning: 'làm ra', family: 'efficient, sufficient, official' },
  { root: 'fic', label: 'FIC', meaning: 'làm ra', family: 'beneficial, significant, certificate' },
  { root: 'hab', label: 'HAB', meaning: 'có / giữ', family: 'habit, inhabit, rehabilitate' },
  { root: 'lect', label: 'LECT', meaning: 'chọn / thu thập / đọc', family: 'select, collect, lecture' },
  { root: 'mens', label: 'MENS', meaning: 'đo lường', family: 'dimension, immense, commensurate' },
  { root: 'nunci', label: 'NUNCI', meaning: 'báo / tuyên bố', family: 'enunciate, pronunciation' },
  { root: 'ordin', label: 'ORDIN', meaning: 'thứ tự / sắp xếp', family: 'coordinate, subordinate, ordinary' },
  { root: 'par', label: 'PAR', meaning: 'chuẩn bị / ngang hàng', family: 'prepare, compare, repair, separate' },
  { root: 'pair', label: 'PAIR', meaning: 'sửa / ghép đôi', family: 'repair, impair, pair' },
  { root: 'pet', label: 'PET', meaning: 'tìm / hướng tới', family: 'compete, petition, repetitive' },
  { root: 'plac', label: 'PLAC', meaning: 'làm hài lòng / đặt', family: 'complacent, replace, displace' },
  { root: 'prehend', label: 'PREHEND', meaning: 'nắm bắt / hiểu', family: 'comprehend, apprehend' },
  { root: 'prehens', label: 'PREHENS', meaning: 'nắm bắt / bao gồm', family: 'comprehensive, apprehension' },
  { root: 'prim', label: 'PRIM', meaning: 'đầu tiên', family: 'primary, primitive, prime' },
  { root: 'prin', label: 'PRIN', meaning: 'đầu tiên / chính', family: 'principal, principle' },
  { root: 'quer', label: 'QUER', meaning: 'hỏi / tìm', family: 'query, conquer' },
  { root: 'rat', label: 'RAT', meaning: 'tính toán / hợp lý', family: 'rational, ratio, rate' },
  { root: 'scend', label: 'SCEND', meaning: 'leo lên / xuống', family: 'ascend, descend, transcend' },
  { root: 'sec', label: 'SEC', meaning: 'theo sau / cắt', family: 'consecutive, prosecute, sector' },
  { root: 'sid', label: 'SID', meaning: 'ngồi / đặt', family: 'preside, reside, consider, subsidiary' },
  { root: 'sper', label: 'SPER', meaning: 'hy vọng / thịnh vượng', family: 'prosper, prosperous, desperate' },
  { root: 'stip', label: 'STIP', meaning: 'quy định / ấn vào', family: 'stipulate, stipulation' },
  { root: 'suad', label: 'SUAD', meaning: 'khuyên bảo', family: 'persuade, dissuade' },
  { root: 'suas', label: 'SUAS', meaning: 'khuyên / thuyết phục', family: 'persuasion, persuasive' },
  { root: 'sumpt', label: 'SUMPT', meaning: 'lấy / tiêu dùng', family: 'assumption, consumption, resume' },
  { root: 'tect', label: 'TECT', meaning: 'che chở / bảo vệ', family: 'protect, detect, architect' },
  { root: 'temper', label: 'TEMPER', meaning: 'điều chỉnh / pha trộn', family: 'temper, temperature, tamper' },
  { root: 'tin', label: 'TIN', meaning: 'giữ chặt', family: 'continue, pertinent, continent' },
  { root: 'toler', label: 'TOLER', meaning: 'chịu đựng', family: 'tolerate, tolerance, tolerable' },
  { root: 'trud', label: 'TRUD', meaning: 'đẩy vào', family: 'intrude, protrude, obtrude' },
  { root: 'trus', label: 'TRUS', meaning: 'đẩy / xâm nhập', family: 'intrusive, intrusion' },
  { root: 'tut', label: 'TUT', meaning: 'bảo vệ / chỉ dẫn', family: 'tutor, tuition, substitute' },
  { root: 'tuit', label: 'TUIT', meaning: 'nhìn / trực giác', family: 'intuition, intuitive, tuition' },
  { root: 'ultim', label: 'ULTIM', meaning: 'cuối cùng', family: 'ultimate, ultimatum' },
  { root: 'us', label: 'US', meaning: 'sử dụng', family: 'reuse, abuse, usual, utility' },
  { root: 'util', label: 'UTIL', meaning: 'có ích / dùng', family: 'utility, utilize, utilization' },
  { root: 'vag', label: 'VAG', meaning: 'lang thang / mơ hồ', family: 'vague, extravagant' },
  { root: 'vari', label: 'VARI', meaning: 'thay đổi / đa dạng', family: 'various, variety, variable' },
  { root: 'veh', label: 'VEH', meaning: 'chở / mang', family: 'vehicle, vehement' },
  { root: 'vect', label: 'VECT', meaning: 'chở / truyền', family: 'convection, vector' },
  { root: 'vend', label: 'VEND', meaning: 'bán', family: 'vendor, vend, vending' },
  { root: 'vest', label: 'VEST', meaning: 'trang phục / đầu tư', family: 'invest, divest, vest' },
  { root: 'vig', label: 'VIG', meaning: 'sức sống / nhanh nhạy', family: 'vigorous, invigorate' },
  { root: 'vind', label: 'VIND', meaning: 'bảo vệ / chứng minh', family: 'vindicate, revenge' },
  { root: 'vot', label: 'VOT', meaning: 'cam kết / nguyện', family: 'devote, vote, pivot' },
  { root: 'plaud', label: 'PLAUD', meaning: 'vỗ tay / khen', family: 'applaud, plausible' },
  { root: 'plaus', label: 'PLAUS', meaning: 'vỗ tay / hợp lý', family: 'applause, plausible' },
  { root: 'merg', label: 'MERG', meaning: 'chìm / nhập vào', family: 'merge, emerge, submerge' },
  { root: 'mers', label: 'MERS', meaning: 'nhúng / đắm chìm', family: 'immerse, emergency, immersion' },
  { root: 'fend', label: 'FEND', meaning: 'chống đỡ / bảo vệ', family: 'defend, offend, fend' },
  { root: 'fens', label: 'FENS', meaning: 'chống đỡ / bảo vệ', family: 'defensive, offensive, offense' },
  { root: 'firm', label: 'FIRM', meaning: 'vững chắc / xác nhận', family: 'confirm, affirm, firm' },
  { root: 'fix', label: 'FIX', meaning: 'gắn chặt', family: 'affix, prefix, suffix' },
  { root: 'flig', label: 'FLIG', meaning: 'va đập / gây ra', family: 'conflict, inflict' },
  { root: 'flict', label: 'FLICT', meaning: 'va đập / xung đột', family: 'conflict, inflict, afflict' },
  { root: 'fus', label: 'FUS', meaning: 'đổ / tràn / hòa', family: 'confuse, refuse, diffuse, refund' },
  { root: 'her', label: 'HER', meaning: 'dính / gắn bó', family: 'adhere, cohere, inherent' },
  { root: 'hes', label: 'HES', meaning: 'dính / gắn kết', family: 'adhesion, cohesive, hesitate' },
  { root: 'integr', label: 'INTEGR', meaning: 'nguyên vẹn / toàn bộ', family: 'integrate, integrity, integral' },
  { root: 'join', label: 'JOIN', meaning: 'nối kết', family: 'rejoin, adjoin, joint' },
  { root: 'junct', label: 'JUNCT', meaning: 'nối kết', family: 'junction, adjunct, conjunction' },
  { root: 'just', label: 'JUST', meaning: 'công bằng / điều chỉnh', family: 'adjust, justify, justice' },
  { root: 'lax', label: 'LAX', meaning: 'nới lỏng', family: 'relax, relaxation' },
  { root: 'lit', label: 'LIT', meaning: 'chữ viết / đọc', family: 'literacy, literature, literal' },
  { root: 'liter', label: 'LITER', meaning: 'chữ cái / văn bản', family: 'literal, illiterate, obliterate' },
  { root: 'long', label: 'LONG', meaning: 'dài / kéo dài', family: 'prolong, belong, longevity' },
  { root: 'lud', label: 'LUD', meaning: 'chơi / ám chỉ', family: 'allude, elude, prelude' },
  { root: 'lus', label: 'LUS', meaning: 'chơi / ảo ảnh', family: 'illusion, conclusion' },
  { root: 'maj', label: 'MAJ', meaning: 'lớn hơn', family: 'major, majority, majestic' },
  { root: 'mon', label: 'MON', meaning: 'nhắc / cảnh báo', family: 'monitor, admonish, monument' },
  { root: 'monit', label: 'MONIT', meaning: 'nhắc nhở / giám sát', family: 'monitor, premonition' },
  { root: 'mult', label: 'MULT', meaning: 'nhiều', family: 'multiple, multiply, multitude' },
  { root: 'mun', label: 'MUN', meaning: 'chung / nhiệm vụ', family: 'community, communicate, immune' },
  { root: 'norm', label: 'NORM', meaning: 'chuẩn mực', family: 'normal, abnormal, enormous' },
  { root: 'null', label: 'NULL', meaning: 'vô hiệu / trống', family: 'nullify, null, annul' },
  { root: 'omn', label: 'OMN', meaning: 'tất cả', family: 'omnipotent, omnipresent' },
  { root: 'orig', label: 'ORIG', meaning: 'nguồn gốc / bắt đầu', family: 'origin, original, originate' },
  { root: 'orn', label: 'ORN', meaning: 'trang trí', family: 'adorn, ornament' },
  { root: 'pac', label: 'PAC', meaning: 'hòa bình / thỏa thuận', family: 'pact, pacific, impact' },
  { root: 'patr', label: 'PATR', meaning: 'cha / tổ quốc', family: 'patron, sponsor, expatriate' },
  { root: 'pen', label: 'PEN', meaning: 'hình phạt / gần như', family: 'penalty, penalize, compensate' },
  { root: 'pun', label: 'PUN', meaning: 'phạt', family: 'punish, impunity' },
  { root: 'polit', label: 'POLIT', meaning: 'công dân / lịch sự', family: 'policy, polite, politics' },
  { root: 'pot', label: 'POT', meaning: 'có khả năng / quyền', family: 'potential, potent, impotent' },
  { root: 'preci', label: 'PRECI', meaning: 'giá trị', family: 'appreciate, depreciate, precious' },
  { root: 'prais', label: 'PRAIS', meaning: 'đánh giá / khen', family: 'appraise, praise' },
  { root: 'priv', label: 'PRIV', meaning: 'riêng tư / tước bỏ', family: 'private, privilege, deprive' },
  { root: 'proxim', label: 'PROXIM', meaning: 'gần', family: 'approximate, proximity' },
  { root: 'pur', label: 'PUR', meaning: 'tinh khiết / làm sạch', family: 'purify, pure, purge' },
  { root: 'quiet', label: 'QUIET', meaning: 'yên tĩnh / nghỉ', family: 'quiet, acquiesce' },
  { root: 'quit', label: 'QUIT', meaning: 'rời / miễn / đủ', family: 'acquit, quite, quit' },
  { root: 'quot', label: 'QUOT', meaning: 'trích dẫn / phần', family: 'quote, quota, quotient' },
  { root: 'ras', label: 'RAS', meaning: 'cạo / xóa', family: 'erase, razor, abrasion' },
  { root: 'rad', label: 'RAD', meaning: 'rễ / tia', family: 'radical, eradicate, radiate' },
  { root: 'rend', label: 'REND', meaning: 'trả lại / trao', family: 'render, surrender' },
  { root: 'reput', label: 'REPUT', meaning: 'đánh giá / danh tiếng', family: 'reputation, reputable' },
  { root: 'riv', label: 'RIV', meaning: 'dòng chảy / bắt nguồn', family: 'derive, arrive, rival' },
  { root: 'rot', label: 'ROT', meaning: 'xoay / bánh xe', family: 'rotate, rotation, routine' },
  { root: 'sacr', label: 'SACR', meaning: 'thiêng liêng / dâng', family: 'sacred, sacrifice' },
  { root: 'secr', label: 'SECR', meaning: 'tách riêng / bí mật', family: 'secret, secretary' },
  { root: 'salv', label: 'SALV', meaning: 'cứu / an toàn', family: 'salvage, salvation' },
  { root: 'scand', label: 'SCAND', meaning: 'leo / vấp', family: 'scandal, scan' },
  { root: 'semin', label: 'SEMIN', meaning: 'hạt giống / gieo', family: 'seminar, disseminate' },
  { root: 'sert', label: 'SERT', meaning: 'gắn vào / khẳng định', family: 'insert, assert, desert' },
  { root: 'sort', label: 'SORT', meaning: 'loại / chia phần', family: 'assort, resort, sort' },
  { root: 'speci', label: 'SPECI', meaning: 'loại / riêng biệt', family: 'special, specify, specimen' },
  { root: 'stimul', label: 'STIMUL', meaning: 'thúc đẩy / kích thích', family: 'stimulate, stimulus' },
  { root: 'stinct', label: 'STINCT', meaning: 'chấm dấu / phân biệt', family: 'distinct, extinct, instinct' },
  { root: 'summ', label: 'SUMM', meaning: 'đỉnh cao / tổng', family: 'summary, summit, consummate' },
  { root: 'surg', label: 'SURG', meaning: 'trỗi dậy / vươn lên', family: 'surge, resurgent' },
  { root: 'tabul', label: 'TABUL', meaning: 'bảng / danh mục', family: 'tabulate, table' },
  { root: 'tard', label: 'TARD', meaning: 'chậm trễ', family: 'tardy, retard' },
  { root: 'tenu', label: 'TENU', meaning: 'mỏng manh', family: 'tenuous, attenuate' },
  { root: 'trem', label: 'TREM', meaning: 'run rẩy / rất lớn', family: 'tremendous, tremble' },
  { root: 'und', label: 'UND', meaning: 'sóng / tràn ngập', family: 'abundant, redundant, inundate' },
  { root: 'urg', label: 'URG', meaning: 'thúc giục', family: 'urgent, urge' },
  { root: 'vail', label: 'VAIL', meaning: 'có ích / thắng thế', family: 'avail, available, prevail' },
  { root: 'verb', label: 'VERB', meaning: 'lời nói / từ', family: 'verbal, adverb, proverb' },
  { root: 'vok', label: 'VOK', meaning: 'gọi', family: 'revoke, invoke, provoke' },
  { root: 'volunt', label: 'VOLUNT', meaning: 'tự nguyện / ý muốn', family: 'volunteer, voluntary' },
  { root: 'volut', label: 'VOLUT', meaning: 'xoay / phát triển', family: 'evolution, revolution, solution' },
  { root: 'stit', label: 'STIT', meaning: 'đứng / thiết lập', family: 'superstition, constituent' },
  { root: 'satis', label: 'SATIS', meaning: 'đủ / hài lòng', family: 'satisfy, satisfaction, dissatisfy' },
  { root: 'sustain', label: 'SUSTAIN', meaning: 'duy trì / nâng đỡ', family: 'sustain, sustainable, sustainability' },
  { root: 'avail', label: 'AVAIL', meaning: 'sẵn có / hữu ích', family: 'available, availability, prevail' },
  { root: 'respon', label: 'RESPON', meaning: 'trả lời / tương ứng', family: 'respond, correspond, responsible' },
  { root: 'respond', label: 'RESPOND', meaning: 'trả lời / đáp lại', family: 'respond, correspond, respondent' },
  { root: 'respons', label: 'RESPONS', meaning: 'trả lời / chịu trách nhiệm', family: 'response, responsible, responsibility' },
  { root: 'ent', label: 'ENT', meaning: 'đi / tồn tại', family: 'ambient, orient, absent' },
  { root: 'amb', label: 'AMBI', meaning: 'đi xung quanh', family: 'ambience, ambient, ambitious' },
];

const mnemonicCache = new Map<string, string>();

function formatMeaningTail(meaning: string): string {
  const m = meaning.trim();
  if (!m) return '';
  return ` = ${m}`;
}

function matchPrefix(word: string): { rule: AffixRule; rest: string } | null {
  for (const rule of PREFIX_RULES) {
    if (!word.startsWith(rule.affix)) continue;
    const rest = word.slice(rule.affix.length);
    const minStem = rule.minStem ?? 3;
    if (rest.length < minStem) continue;
    if (rule.guard && !rule.guard(word, rest)) continue;
    return { rule, rest };
  }
  return null;
}

function matchSuffix(word: string): { rule: AffixRule; stem: string } | null {
  for (const rule of SUFFIX_RULES) {
    if (!word.endsWith(rule.affix)) continue;
    const stem = word.slice(0, word.length - rule.affix.length);
    const minStem = rule.minStem ?? 3;
    if (stem.length < minStem) continue;
    if (rule.guard && !rule.guard(word, stem)) continue;
    return { rule, stem };
  }
  return null;
}

function matchRoot(segment: string): RootRule | null {
  if (!segment || segment.length < 3) return null;
  // Exact root match only (or root + single linking vowel i/o/e) — prevents false substring hits
  // like "agenda" matching "gen", "briefing" matching "fin", or "miss" matching Latin "mittere".
  const candidates = [segment];
  if (segment.length >= 4 && /[ioe]$/.test(segment)) {
    candidates.push(segment.slice(0, -1));
  }
  for (const cand of candidates) {
    for (const r of ROOT_RULES) {
      if (cand === r.root) {
        return r;
      }
    }
  }
  return null;
}

const IN_INTO_STEMS = [
  'struct', 'ject', 'clud', 'clus', 'nov', 'press', 'form', 'port', 'sert', 'flu',
  'cre', 'vest', 'spect', 'spir', 'clin', 'cit', 'dic', 'duc', 'tend', 'volv',
  'vent', 'patient', 'vok', 'stall', 'stinct', 'tegr', 'tent', 'terr', 'ton', 'trac',
  'trins', 'tuit', 'vad', 'prove', 'prow',
];

const DIS_AWAY_STEMS = ['pos', 'tribut', 'miss', 'rupt', 'sect', 'semin', 'solv', 'pers', 'play', 'plac', 'tanc', 'patch', 'card', 'pel'];

const DE_INTENSIVE_STEMS = ['clar', 'clare', 'fin', 'sign', 'serv', 'scrib', 'script', 'cide', 'pend', 'monstr', 'termin', 'tail', 'vot', 'mand', 'velop'];

const OUT_OUTSIDE_STEMS = ['patient', 'side', 'door', 'line', 'put', 'let', 'come', 'set', 'break', 'stock', 'network', 'check', 'worn', 'sourc', 'post', 'look', 'lay', 'skirt'];

const NOUN_AL_STEMS = new Set(['approv', 'dispos', 'propos', 'arriv', 'renew', 'remov', 'referr', 'withdraw', 'surviv', 'deni', 'buri', 'betray', 'port', 'rehears', 'dismiss', 'refus', 'recit', 'reviv', 'retriev', 'revers', 'apprais', 'betrothal']);

const ADJ_LY_STEMS = new Set(['time', 'friend', 'cost', 'order', 'like', 'live', 'love', 'dead', 'elder', 'lone', 'hour', 'day', 'dai', 'week', 'month', 'quarter', 'year', 'world', 'home', 'man', 'woman', 'child', 'mother', 'father', 'brother', 'sister', 'heaven', 'earth', 'king', 'lord', 'sick', 'silly', 'ugly', 'week']);

const HYPHEN_PREFIXES = new Set([
  'pre', 'post', 're', 'non', 'co', 'multi', 'semi', 'anti', 'inter',
  'sub', 'un', 'over', 'under', 'micro', 'macro', 'auto', 'bio', 'eco',
  'trans', 'super', 'extra', 'contra', 'mis', 'mal', 'e',
]);

function shortLocalGloss(entry: LocalRootEntry): string {
  const pri = entry.primary.trim();
  const eqIdx = pri.lastIndexOf('=');
  if (eqIdx !== -1) {
    return pri.slice(eqIdx + 1).replace(/[.]+$/, '').trim();
  }
  const arrowIdx = pri.lastIndexOf('→');
  if (arrowIdx !== -1) {
    return pri.slice(arrowIdx + 1).replace(/[.]+$/, '').trim();
  }
  return pri.length <= 42 ? pri : pri.slice(0, 42).trim() + '…';
}

function resolvePrefixMeaning(rule: AffixRule, meaning: string, rest = ''): string {
  const m = meaning.toLowerCase();
  const r = rest.toLowerCase();
  const isNeg = /(không|vô |bất |chưa|phi |trái|thiếu|mất|chẳng|chống)/.test(m);
  if (rule.affix === 'in' || rule.affix === 'im') {
    if (isNeg) return 'không';
    if (/(vào|trong|nhập|gồm|chứa|đưa vào|gây|ấn|thông tin|nội trú|đổi mới|cải thiện)/.test(m)) return 'vào trong';
    if (IN_INTO_STEMS.some((s) => r.startsWith(s))) return 'vào trong';
    return 'không';
  }
  if (rule.affix === 'de') {
    if (/(giảm|xuống|hạ|mất|bỏ|khấu trừ|trừ đi)/.test(m)) return 'xuống / bỏ';
    if (DE_INTENSIVE_STEMS.some((s) => r.startsWith(s))) return 'hoàn toàn';
    return rule.meaning;
  }
  if (rule.affix === 'dis') {
    if (DIS_AWAY_STEMS.some((s) => r.startsWith(s))) return 'tách ra / đặt đi';
    if (isNeg) return 'không';
    if (/(tách|phân|rải|chia|khắp|loại bỏ|thải|gạt|dời)/.test(m)) return 'tách ra / khắp';
    return rule.meaning;
  }
  if (rule.affix === 'out') {
    if (OUT_OUTSIDE_STEMS.some((s) => r.startsWith(s))) return 'bên ngoài / ra ngoài';
    if (/(ngoài|ngoại|ra ngoài|hết)/.test(m)) return 'bên ngoài / ra ngoài';
    return 'vượt hơn';
  }
  return rule.meaning;
}

function resolveSuffixMeaning(rule: AffixRule, stem: string): string {
  if (rule.affix === 'al' && NOUN_AL_STEMS.has(stem)) return 'danh từ';
  if (rule.affix === 'ly' && ADJ_LY_STEMS.has(stem)) return 'tính từ';
  return rule.meaning;
}

function findKnownCore(segment: string): { label: string; meaning: string; altRoot?: RootRule; isLocalAlt?: string } | null {
  if (!segment || segment.length < 2) return null;

  // Normalize common stem spelling shifts at suffix boundaries:
  // e.g. "vulner" / "valu" -> "value", "elig" -> "lig", "rely/reli", "accommod" -> "commod"
  const variants = new Set<string>([segment]);
  if (segment.endsWith('i') && segment.length >= 4) {
    variants.add(segment.slice(0, -1) + 'y');
    variants.add(segment.slice(0, -1) + 'e');
  }
  if (segment.endsWith('abil') && segment.length >= 6) variants.add(segment.slice(0, -4));
  if (segment.endsWith('ibil') && segment.length >= 6) variants.add(segment.slice(0, -4));
  if (segment.endsWith('at') && segment.length >= 5) variants.add(segment.slice(0, -2) + 'ate');
  variants.add(segment + 'e');
  if (segment.endsWith('e') && segment.length >= 4) variants.add(segment.slice(0, -1));
  if (/([bcdfglmnprst])\1$/.test(segment) && segment.length >= 4) {
    variants.add(segment.slice(0, -1));
  }

  for (const cand of variants) {
    const stemMean = COMMON_STEMS[cand];
    if (stemMean) {
      return { label: segment.toUpperCase(), meaning: stemMean };
    }
    const local = LOCAL_ROOT_MNEMONICS[cand];
    if (local) {
      return { label: segment.toUpperCase(), meaning: shortLocalGloss(local), isLocalAlt: local.alt };
    }
    const rRule = matchRoot(cand);
    if (rRule) {
      return { label: rRule.label, meaning: rRule.meaning, altRoot: rRule };
    }
  }
  return null;
}

function peelSuffixStages(stem: string, maxSteps = 3): { core: string; suffixes: AffixRule[] }[] {
  const stages: { core: string; suffixes: AffixRule[] }[] = [];
  let current = stem;
  const suffixes: AffixRule[] = [];
  for (let i = 0; i < maxSteps; i++) {
    const m = matchSuffix(current);
    if (!m) break;
    if (m.stem.length < 2) break;
    suffixes.unshift(m.rule); // Keep outer suffixes at the end
    current = m.stem;
    stages.push({ core: current, suffixes: [...suffixes] });

    // Handle -ability / -ibility spelling: "vulnerab" -> "vulner + -able + -ity", "eligib" -> "elig + -ible + -ity"
    if ((m.rule.affix === 'ity' || m.rule.affix === 'ty') && /[a-z](?:ab|ib)il$/.test(current)) {
      suffixes.unshift({
        affix: current.slice(-4),
        label: current.endsWith('abil') ? '-ABLE' : '-IBLE',
        meaning: 'có thể',
      });
      current = current.slice(0, -4);
      stages.push({ core: current, suffixes: [...suffixes] });
    }
  }
  return stages;
}

function analyzeSingleByRules(
  rawWord: string,
  meaning: string,
  preferAlt: boolean
): FreeMnemonicResult | null {
  const word = rawWord.toLowerCase().replace(/[^a-z-]/g, '');
  if (!word || word.length < 3) return null;

  // Handle hyphenated words ONLY when the first part is a real morphological prefix
  // Never emit trivial splits like "WI + FI" or "LAST + MINUTE".
  if (word.includes('-')) {
    const parts = word.split('-').filter(Boolean);
    if (parts.length === 2 && HYPHEN_PREFIXES.has(parts[0])) {
      const [first, second] = parts;
      const pLabel =
        first === 'e'
          ? 'E (điện tử)'
          : first === 'eco'
          ? 'ECO (sinh thái / môi trường)'
          : first === 'macro'
          ? 'MACRO (vĩ mô / lớn)'
          : first === 'bio'
          ? 'BIO (sinh học / sự sống)'
          : (() => {
              const pref = PREFIX_RULES.find((r) => r.affix === first);
              return pref ? `${pref.label} (${resolvePrefixMeaning(pref, meaning, second)})` : '';
            })();
      if (pLabel) {
        const hit = LOCAL_ROOT_MNEMONICS[second];
        const stemMeaning = COMMON_STEMS[second];
        const sLabel = hit
          ? `${second.toUpperCase()} (${shortLocalGloss(hit)})`
          : stemMeaning
          ? `${second.toUpperCase()} (${stemMeaning})`
          : second.toUpperCase();
        return {
          mnemonic: `${pLabel} + ${sLabel}${meaning.trim() ? ` → ${meaning.trim()}` : ' → ghép nghĩa các phần'}`,
          source: 'rules',
          note: '',
        };
      }
    }
    return null;
  }

  // Try stripping 0, 1, or 2 prefixes paired with staged suffix peeling,
  // and pick the decomposition with the highest valid morpheme count & recognized core.
  interface CandidateSplit {
    prefixes: { rule: AffixRule; restAfter: string }[];
    core: string;
    coreHit: NonNullable<ReturnType<typeof findKnownCore>>;
    suffixes: AffixRule[];
    score: number;
  }

  const candidates: CandidateSplit[] = [];

  const tryEvaluate = (prefixes: { rule: AffixRule; restAfter: string }[], body: string) => {
    // Variant A: body as-is (for single-prefix + full word, e.g. un + precedent)
    if (prefixes.length > 0 && body.length >= 3) {
      const wholeHit = findKnownCore(body);
      if (wholeHit) {
        candidates.push({
          prefixes,
          core: body,
          coreHit: wholeHit,
          suffixes: [],
          score: prefixes.length * 3 + (wholeHit.altRoot ? 4 : 3) + body.length * 0.1,
        });
      }
    }

    // Variant B: test EVERY suffix-peeling stage so "vulner + -ability" isn't lost to "vuln + -er"
    for (const stage of peelSuffixStages(body, 3)) {
      if (stage.suffixes.length > 0 && (prefixes.length + stage.suffixes.length) >= 1) {
        const coreHit = findKnownCore(stage.core);
        if (coreHit) {
          candidates.push({
            prefixes,
            core: stage.core,
            coreHit,
            suffixes: stage.suffixes,
            score: prefixes.length * 3 + stage.suffixes.length * 2.5 + (coreHit.altRoot ? 4 : 3),
          });
        }
      }
    }
  };

  // 0 prefixes
  tryEvaluate([], word);

  // 1 prefix
  const p1 = matchPrefix(word);
  if (p1 && p1.rest.length >= 3) {
    tryEvaluate([{ rule: p1.rule, restAfter: p1.rest }], p1.rest);
    // 2 prefixes (e.g. pre- + re- + quis + -ite, un- + pre- + ced + -ent + -ed, re- + im- + burs + -ment)
    const p2 = matchPrefix(p1.rest);
    if (p2 && p2.rest.length >= 3) {
      tryEvaluate(
        [
          { rule: p1.rule, restAfter: p1.rest },
          { rule: p2.rule, restAfter: p2.rest },
        ],
        p2.rest
      );
    }
  }

  // Also test stripping suffixes FIRST then 1-2 prefixes (handles suffix guards or edge cases)
  for (const stage of peelSuffixStages(word, 2)) {
    if (stage.suffixes.length > 0 && stage.core.length >= 5) {
      const pt1 = matchPrefix(stage.core);
      if (pt1 && pt1.rest.length >= 3) {
        const hit1 = findKnownCore(pt1.rest);
        if (hit1) {
          candidates.push({
            prefixes: [{ rule: pt1.rule, restAfter: pt1.rest }],
            core: pt1.rest,
            coreHit: hit1,
            suffixes: stage.suffixes,
            score: 3 + stage.suffixes.length * 2.5 + (hit1.altRoot ? 4 : 3),
          });
        }
        const pt2 = matchPrefix(pt1.rest);
        if (pt2 && pt2.rest.length >= 3) {
          const hit2 = findKnownCore(pt2.rest);
          if (hit2) {
            candidates.push({
              prefixes: [
                { rule: pt1.rule, restAfter: pt1.rest },
                { rule: pt2.rule, restAfter: pt2.rest },
              ],
              core: pt2.rest,
              coreHit: hit2,
              suffixes: stage.suffixes,
              score: 6 + stage.suffixes.length * 2.5 + (hit2.altRoot ? 4 : 3),
            });
          }
        }
      }
    }
  }

  const valid = candidates.filter((c) => c.prefixes.length + c.suffixes.length >= 1);
  if (valid.length === 0) return null;

  valid.sort((a, b) => b.score - a.score);
  const best = valid[0];

  if (preferAlt) {
    if (best.coreHit.isLocalAlt) {
      return { mnemonic: best.coreHit.isLocalAlt, source: 'local', note: '' };
    }
    if (best.coreHit.altRoot) {
      const r = best.coreHit.altRoot;
      return {
        mnemonic: `Gốc ${r.label} (${r.meaning}): cùng họ từ ${r.family}${formatMeaningTail(meaning)}.`,
        source: 'rules',
        note: '',
      };
    }
  }

  const pieces: string[] = [];
  for (const p of best.prefixes) {
    pieces.push(`${p.rule.label} (${resolvePrefixMeaning(p.rule, meaning, p.restAfter)})`);
  }
  pieces.push(`${best.coreHit.label} (${best.coreHit.meaning})`);
  for (const s of best.suffixes) {
    pieces.push(`${s.label} (${resolveSuffixMeaning(s, best.core)})`);
  }

  if (pieces.length < 2) return null;
  const arrow = meaning.trim() ? ` → ${meaning.trim()}` : ' → ghép nghĩa các thành phần';
  return {
    mnemonic: `${pieces.join(' + ')}${arrow}`,
    source: 'rules',
    note: '',
  };
}

export function lookupFreeRootMnemonic(
  word: string,
  _pos: string,
  meaning: string,
  previous = ''
): FreeMnemonicResult | null {
  const cleaned = word.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length < 2 || !/[a-z]/.test(cleaned)) return null;

  const preferAlt = Boolean(previous.trim());

  // Tier 1: Curated TOEIC etymology dictionary (exact single word or phrase)
  const exact = LOCAL_ROOT_MNEMONICS[cleaned];
  if (exact) {
    const pick = preferAlt && exact.alt && previous.trim() !== exact.alt
      ? exact.alt
      : exact.primary;
    return {
      mnemonic: pick,
      source: 'local',
      note: '',
    };
  }

  // Tier 2: Rule-based single-word morpheme analyzer (prefer curated inflected base form first)
  const tokens = cleaned.split(/\s+/);
  if (tokens.length === 1) {
    const strippedVariants = [
      cleaned.replace(/ies$/, 'y'),
      cleaned.replace(/es$/, ''),
      cleaned.replace(/s$/, ''),
      cleaned.replace(/ied$/, 'y'),
      cleaned.replace(/ed$/, 'e'),
      cleaned.replace(/ed$/, ''),
      cleaned.replace(/ing$/, 'e'),
      cleaned.replace(/ing$/, ''),
    ].filter((v) => v !== cleaned && v.length >= 3);

    for (const base of strippedVariants) {
      const baseHit = LOCAL_ROOT_MNEMONICS[base];
      if (baseHit) {
        const text = preferAlt && baseHit.alt && previous.trim() !== baseHit.alt
          ? baseHit.alt
          : baseHit.primary;
        return {
          mnemonic: text,
          source: 'local',
          note: '',
        };
      }
    }

    const cacheKey = `${cleaned}||${meaning.trim().toLowerCase()}||${preferAlt ? 'alt' : 'pri'}`;
    const cached = mnemonicCache.get(cacheKey);
    if (cached) {
      return {
        mnemonic: cached,
        source: 'rules',
        note: '',
      };
    }

    const ruleHit = analyzeSingleByRules(cleaned, meaning, preferAlt);
    if (ruleHit) {
      mnemonicCache.set(cacheKey, ruleHit.mnemonic);
      return ruleHit;
    }

    return null;
  }

  // Tier 3: Phrase — find the richest content word inside the phrase (strip punctuation like "(report)")
  const stopWords = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'by', 'from', 'as', 'is', 'be']);
  const contentTokens = tokens
    .map((t) => t.replace(/^[^a-z]+|[^a-z]+$/g, ''))
    .filter((t) => !stopWords.has(t) && t.length >= 3);

  for (const tok of contentTokens) {
    const tokHit = LOCAL_ROOT_MNEMONICS[tok];
    if (tokHit) {
      const text = preferAlt && tokHit.alt ? tokHit.alt : tokHit.primary;
      return {
        mnemonic: `Từ khóa "${tok}": ${text}`,
        source: 'local',
        note: '',
      };
    }
  }

  for (const tok of contentTokens) {
    const tokRule = analyzeSingleByRules(tok, meaning, preferAlt);
    if (tokRule) {
      return {
        mnemonic: `Từ khóa "${tok}": ${tokRule.mnemonic}`,
        source: 'rules',
        note: '',
      };
    }
  }

  return null;
}

const LATIN_LEMMA_VI: Record<string, string> = {
  // High-frequency Latin prefixes & particles
  prae: 'trước',
  pre: 'trước',
  con: 'cùng nhau',
  com: 'cùng nhau',
  col: 'cùng nhau',
  cor: 'cùng nhau',
  co: 'cùng nhau',
  dis: 'tách ra / ngược lại',
  dif: 'tách ra',
  ex: 'ra ngoài',
  ab: 'rời xa',
  abs: 'rời xa',
  ad: 'hướng tới',
  ac: 'hướng tới',
  af: 'hướng tới',
  ag: 'hướng tới',
  al: 'hướng tới',
  ap: 'hướng tới',
  ar: 'hướng tới',
  as: 'hướng tới',
  at: 'hướng tới',
  de: 'xuống / rời bỏ',
  in: 'vào trong / không',
  im: 'vào trong / không',
  il: 'không / vào trong',
  ir: 'không / vào trong',
  inter: 'giữa',
  intra: 'bên trong',
  ob: 'đối diện / chống lại',
  op: 'đối diện / chống lại',
  oc: 'đối diện',
  per: 'xuyên qua / hoàn toàn',
  post: 'sau',
  pro: 'về phía trước / thay cho',
  re: 'lại / trở về',
  se: 'tách riêng',
  sub: 'dưới',
  suc: 'dưới',
  suf: 'dưới',
  sug: 'dưới',
  sup: 'dưới',
  sus: 'dưới / nâng lên',
  super: 'trên / vượt quá',
  trans: 'xuyên qua / sang bên kia',
  tra: 'xuyên qua',
  ultra: 'vượt quá',
  ambi: 'hai bên / xung quanh',
  circum: 'xung quanh',
  contra: 'chống lại',
  extra: 'bên ngoài',
  // Core Latin/Greek root lemmas (macron-stripped)
  pono: 'đặt',
  compono: 'đặt cùng nhau, ghép lại',
  cedo: 'đi / nhường',
  praecedo: 'đi trước',
  duco: 'dẫn dắt',
  facio: 'làm',
  fero: 'mang / đem',
  mitto: 'gửi / thả',
  specio: 'nhìn / quan sát',
  teneo: 'giữ',
  traho: 'kéo',
  verto: 'xoay / đổi',
  venio: 'đến',
  video: 'nhìn thấy',
  scribo: 'viết',
  struo: 'xây dựng',
  porto: 'mang / chở',
  premo: 'ấn / ép',
  rego: 'cai quản / chỉ dẫn',
  servo: 'giữ / phục vụ',
  solvo: 'tháo gỡ / giải quyết',
  sto: 'đứng',
  tendo: 'kéo căng / hướng tới',
  capio: 'nắm / nhận',
  claudo: 'đóng',
  curro: 'chạy',
  dico: 'nói',
  ago: 'làm / đẩy',
  cado: 'rơi',
  credo: 'tin',
  do: 'cho / trao',
  eo: 'đi',
  gero: 'mang / thực hiện',
  iacio: 'ném',
  jacio: 'ném',
  lego: 'chọn / đọc',
  loquor: 'nói',
  moveo: 'chuyển động',
  pello: 'đẩy',
  pendo: 'treo / cân / trả',
  plico: 'gấp / xếp',
  probo: 'thử / chứng minh',
  quaero: 'hỏi / tìm kiếm',
  rumpo: 'phá vỡ',
  sequor: 'theo sau',
  sedeo: 'ngồi',
  signo: 'đánh dấu',
  spondeo: 'đáp / hứa',
  sumo: 'lấy / dùng',
  tango: 'chạm',
  voco: 'gọi',
  volvo: 'cuộn / xoay',
  ubi: 'nơi nào',
  ubique: 'khắp nơi',
  que: 'mỗi, và',
  habeo: 'có / giữ',
  scio: 'biết',
  muto: 'thay đổi',
  nosco: 'biết / nhận ra',
  pareo: 'xuất hiện / vâng lời',
  patior: 'chịu đựng',
  pleo: 'lấp đầy',
  prehendo: 'nắm bắt',
  puto: 'nghĩ / tính toán',
  salio: 'nhảy',
  sentio: 'cảm nhận',
  sisto: 'đứng vững',
  stringo: 'siết chặt',
  tribuo: 'trao / đóng góp',
  valeo: 'có giá trị / mạnh',
  vivo: 'sống',
  pes: 'bàn chân',
  pedis: 'bàn chân',
  expedio: 'gỡ chân ra, giải phóng',
  impedio: 'vướng chân, cản trở',
  opus: 'công việc',
  finis: 'giới hạn / kết thúc',
  forma: 'hình dạng',
  lux: 'ánh sáng',
  nomen: 'tên',
  pars: 'phần',
  passus: 'bước chân',
  tempus: 'thời gian',
  terra: 'đất',
  via: 'con đường',
  vita: 'cuộc sống',
  vox: 'giọng nói',
  annus: 'năm',
  aqua: 'nước',
  caput: 'đầu',
  cordis: 'trái tim',
  corpus: 'cơ thể',
  fides: 'niềm tin',
  gradus: 'bước / cấp độ',
  gratia: 'lòng biết ơn',
  lex: 'luật',
  manus: 'bàn tay',
  mens: 'tâm trí',
  modus: 'cách thức / mức độ',
  mors: 'cái chết',
  natura: 'tự nhiên',
  novus: 'mới',
  omnis: 'tất cả',
  ordo: 'trật tự',
  ratio: 'lý do / tỉ lệ',
  rex: 'vua',
  socius: 'bạn đồng hành',
  unus: 'một',
  verus: 'thật',
};

/**
 * Look up a Vietnamese gloss for a single morpheme (prefix like "un-", suffix like "-ment",
 * Latin/Greek root like "struct", or common English stem like "precedent").
 * Reused by freeEtymology.ts so Wiktionary-extracted parts automatically get Vietnamese hints.
 */
export function glossMorpheme(rawToken: string): string {
  const token = rawToken.trim().toLowerCase().replace(/^[*]+/, '');
  if (!token) return '';

  const stripDiacritics = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z]/g, '');

  // Prefix form: "un-", "re-", "pre-", "prae-", "con-"
  if (token.endsWith('-') && token.length > 1) {
    const bare = stripDiacritics(token.slice(0, -1));
    const pRule = PREFIX_RULES.find((r) => r.affix === bare);
    if (pRule) return pRule.meaning;
    if (LATIN_LEMMA_VI[bare]) return LATIN_LEMMA_VI[bare];
    const rootHit = ROOT_RULES.find((r) => r.root === bare);
    if (rootHit) return rootHit.meaning;
    return '';
  }

  // Suffix form: "-ment", "-tion", "-ous"
  if (token.startsWith('-') && token.length > 1) {
    const bare = stripDiacritics(token.slice(1));
    const sRule = SUFFIX_RULES.find((r) => r.affix === bare);
    if (sRule) return sRule.meaning;
    if (bare === 'ed') return 'quá khứ / tính từ';
    if (bare === 'ing') return 'danh động từ / tính từ';
    if (bare === 's' || bare === 'es') return 'số nhiều';
    return '';
  }

  // Exact word / stem / root lookup
  const local = LOCAL_ROOT_MNEMONICS[token];
  if (local) return shortLocalGloss(local);
  if (COMMON_STEMS[token]) return COMMON_STEMS[token];
  if (LATIN_LEMMA_VI[token]) return LATIN_LEMMA_VI[token];
  const rRule = ROOT_RULES.find((r) => r.root === token);
  if (rRule) return rRule.meaning;
  const pRule = PREFIX_RULES.find((r) => r.affix === token);
  if (pRule) return pRule.meaning;

  // Strip Latin/Greek macrons & diacritics (e.g. "pōnō" -> "pono", "cēdō" -> "cedo")
  const cleanLatin = stripDiacritics(token);
  if (cleanLatin) {
    if (LATIN_LEMMA_VI[cleanLatin]) return LATIN_LEMMA_VI[cleanLatin];
    if (cleanLatin !== token) {
      const latinRoot = ROOT_RULES.find((r) => r.root === cleanLatin);
      if (latinRoot) return latinRoot.meaning;
      const latinStem = COMMON_STEMS[cleanLatin];
      if (latinStem) return latinStem;
    }
  }
  const stemMatch = cleanLatin.replace(/(?:ere|are|ire|ari|us|um|is|es|o)$/, '');
  if (stemMatch.length >= 3) {
    if (LATIN_LEMMA_VI[stemMatch]) return LATIN_LEMMA_VI[stemMatch];
    const sRoot = ROOT_RULES.find((r) => r.root === stemMatch);
    if (sRoot) return sRoot.meaning;
  }

  return '';
}

