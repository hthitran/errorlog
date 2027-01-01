/**
 * Free, zero-API-key US IPA lookup in Cambridge Dictionary US style.
 * Works 100% client-side in any browser (including standalone local HTML builds).
 *
 * Strategy:
 *   1. Local curated Cambridge US dictionary (instant, offline, handles n./v. heteronyms & TOEIC core words).
 *   2. Free Dictionary API (https://api.dictionaryapi.dev) — no API key, CORS enabled, prefers US audio entries.
 *   3. Datamuse API (https://api.datamuse.com) — no API key, CORS enabled, CMU-based US IPA fallback.
 */

export type FreeIpaSource = 'local' | 'dictionaryapi' | 'datamuse';

export interface FreeIpaResult {
  ipa: string;
  source: FreeIpaSource;
  note: string;
}

type PosKey = 'n.' | 'v.' | 'adj.' | 'adv.' | 'default';

interface LocalEntry {
  ipa: string;
  note?: string;
}

const LOCAL_US_IPA: Record<string, LocalEntry> = {
  // === Heteronyms (stress/vowel changes by part of speech) ===
  'record||n.': {
    ipa: '/ˈrek.ɚd/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /rɪˈkɔːrd/)',
  },
  'record||v.': {
    ipa: '/rɪˈkɔːrd/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈrek.ɚd/)',
  },
  'present||n.': {
    ipa: '/ˈprez.ənt/',
    note: 'Danh/Tính từ: nhấn âm 1 (khác động từ /prɪˈzent/)',
  },
  'present||adj.': {
    ipa: '/ˈprez.ənt/',
    note: 'Tính từ: nhấn âm 1 (khác động từ /prɪˈzent/)',
  },
  'present||v.': {
    ipa: '/prɪˈzent/',
    note: 'Động từ: nhấn âm 2 (khác danh/tính từ /ˈprez.ənt/)',
  },
  'project||n.': {
    ipa: '/ˈprɑː.dʒekt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /prəˈdʒekt/)',
  },
  'project||v.': {
    ipa: '/prəˈdʒekt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈprɑː.dʒekt/)',
  },
  'conduct||n.': {
    ipa: '/ˈkɑːn.dʌkt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /kənˈdʌkt/)',
  },
  'conduct||v.': {
    ipa: '/kənˈdʌkt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈkɑːn.dʌkt/)',
  },
  'contract||n.': {
    ipa: '/ˈkɑːn.trækt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /kənˈtrækt/)',
  },
  'contract||v.': {
    ipa: '/kənˈtrækt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈkɑːn.trækt/)',
  },
  'permit||n.': {
    ipa: '/ˈpɝː.mɪt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /pɚˈmɪt/)',
  },
  'permit||v.': {
    ipa: '/pɚˈmɪt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈpɝː.mɪt/)',
  },
  'increase||n.': {
    ipa: '/ˈɪn.kriːs/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /ɪnˈkriːs/)',
  },
  'increase||v.': {
    ipa: '/ɪnˈkriːs/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈɪn.kriːs/)',
  },
  'decrease||n.': {
    ipa: '/ˈdiː.kriːs/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /dɪˈkriːs/)',
  },
  'decrease||v.': {
    ipa: '/dɪˈkriːs/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈdiː.kriːs/)',
  },
  'export||n.': {
    ipa: '/ˈek.spɔːrt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /ɪkˈspɔːrt/)',
  },
  'export||v.': {
    ipa: '/ɪkˈspɔːrt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈek.spɔːrt/)',
  },
  'import||n.': {
    ipa: '/ˈɪm.pɔːrt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /ɪmˈpɔːrt/)',
  },
  'import||v.': {
    ipa: '/ɪmˈpɔːrt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈɪm.pɔːrt/)',
  },
  'object||n.': {
    ipa: '/ˈɑːb.dʒɪkt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /əbˈdʒekt/)',
  },
  'object||v.': {
    ipa: '/əbˈdʒekt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈɑːb.dʒɪkt/)',
  },
  'refund||n.': {
    ipa: '/ˈriː.fʌnd/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /rɪˈfʌnd/)',
  },
  'refund||v.': {
    ipa: '/rɪˈfʌnd/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈriː.fʌnd/)',
  },
  'survey||n.': {
    ipa: '/ˈsɝː.veɪ/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /sɚˈveɪ/)',
  },
  'survey||v.': {
    ipa: '/sɚˈveɪ/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈsɝː.veɪ/)',
  },
  'produce||n.': {
    ipa: '/ˈproʊ.duːs/',
    note: 'Danh từ (nông sản): nhấn âm 1 (khác động từ /prəˈduːs/)',
  },
  'produce||v.': {
    ipa: '/prəˈduːs/',
    note: 'Động từ (sản xuất): nhấn âm 2 (khác danh từ /ˈproʊ.duːs/)',
  },
  'conflict||n.': {
    ipa: '/ˈkɑːn.flɪkt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /kənˈflɪkt/)',
  },
  'conflict||v.': {
    ipa: '/kənˈflɪkt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈkɑːn.flɪkt/)',
  },
  'progress||n.': {
    ipa: '/ˈprɑː.ɡres/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /prəˈɡres/)',
  },
  'progress||v.': {
    ipa: '/prəˈɡres/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈprɑː.ɡres/)',
  },
  'address||n.': {
    ipa: '/ˈæd.res/',
    note: 'Danh từ Mỹ: thường nhấn âm 1 (động từ nhấn âm 2 /əˈdres/)',
  },
  'address||v.': {
    ipa: '/əˈdres/',
    note: 'Động từ: nhấn âm 2 (khác danh từ Mỹ /ˈæd.res/)',
  },
  'discount||n.': {
    ipa: '/ˈdɪs.kaʊnt/',
    note: 'Danh từ: nhấn âm 1',
  },
  'discount||v.': {
    ipa: '/dɪsˈkaʊnt/',
    note: 'Động từ: có thể nhấn âm 2 /dɪsˈkaʊnt/ hoặc âm 1',
  },
  'update||n.': {
    ipa: '/ˈʌp.deɪt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /ʌpˈdeɪt/)',
  },
  'update||v.': {
    ipa: '/ʌpˈdeɪt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈʌp.deɪt/)',
  },
  'subject||n.': {
    ipa: '/ˈsʌb.dʒekt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /səbˈdʒekt/)',
  },
  'subject||adj.': {
    ipa: '/ˈsʌb.dʒekt/',
    note: 'Tính từ (subject to): nhấn âm 1',
  },
  'subject||v.': {
    ipa: '/səbˈdʒekt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈsʌb.dʒekt/)',
  },
  'suspect||n.': {
    ipa: '/ˈsʌs.pekt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /səˈspekt/)',
  },
  'suspect||v.': {
    ipa: '/səˈspekt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈsʌs.pekt/)',
  },
  'estimate||n.': {
    ipa: '/ˈes.tə.mət/',
    note: 'Danh từ: đuôi /-mət/ (khác động từ /-meɪt/)',
  },
  'estimate||v.': {
    ipa: '/ˈes.tə.meɪt/',
    note: 'Động từ: đuôi /-meɪt/ (khác danh từ /-mət/)',
  },
  'delegate||n.': {
    ipa: '/ˈdel.ə.ɡət/',
    note: 'Danh từ: đuôi /-ɡət/ (khác động từ /-ɡeɪt/)',
  },
  'delegate||v.': {
    ipa: '/ˈdel.ə.ɡeɪt/',
    note: 'Động từ: đuôi /-ɡeɪt/ (khác danh từ /-ɡət/)',
  },
  'protest||n.': {
    ipa: '/ˈproʊ.test/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /prəˈtest/)',
  },
  'protest||v.': {
    ipa: '/prəˈtest/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈproʊ.test/)',
  },
  'transfer||n.': {
    ipa: '/ˈtræns.fɝː/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /trænsˈfɝː/)',
  },
  'transfer||v.': {
    ipa: '/trænsˈfɝː/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈtræns.fɝː/)',
  },
  'reject||n.': {
    ipa: '/ˈriː.dʒekt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /rɪˈdʒekt/)',
  },
  'reject||v.': {
    ipa: '/rɪˈdʒekt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈriː.dʒekt/)',
  },
  'rebel||n.': {
    ipa: '/ˈreb.əl/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /rɪˈbel/)',
  },
  'rebel||v.': {
    ipa: '/rɪˈbel/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈreb.əl/)',
  },
  'insert||n.': {
    ipa: '/ˈɪn.sɝːt/',
    note: 'Danh từ: nhấn âm 1 (khác động từ /ɪnˈsɝːt/)',
  },
  'insert||v.': {
    ipa: '/ɪnˈsɝːt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈɪn.sɝːt/)',
  },
  'invite||n.': {
    ipa: '/ˈɪn.vaɪt/',
    note: 'Danh từ thân mật: nhấn âm 1 (động từ /ɪnˈvaɪt/)',
  },
  'invite||v.': {
    ipa: '/ɪnˈvaɪt/',
    note: 'Động từ: nhấn âm 2 (khác danh từ /ˈɪn.vaɪt/)',
  },
  'upset||adj.': {
    ipa: '/ʌpˈset/',
    note: 'Tính từ/Động từ: nhấn âm 2',
  },
  'upset||v.': {
    ipa: '/ʌpˈset/',
    note: 'Động từ: nhấn âm 2',
  },
  'upset||n.': {
    ipa: '/ˈʌp.set/',
    note: 'Danh từ: nhấn âm 1',
  },
  'content||n.': {
    ipa: '/ˈkɑːn.tent/',
    note: 'Danh từ (nội dung): nhấn âm 1 (tính từ hài lòng /kənˈtent/)',
  },
  'content||adj.': {
    ipa: '/kənˈtent/',
    note: 'Tính từ (hài lòng): nhấn âm 2 (danh từ /ˈkɑːn.tent/)',
  },
  'minute||n.': {
    ipa: '/ˈmɪn.ɪt/',
    note: 'Danh từ (phút / biên bản): nhấn âm 1',
  },
  'minute||adj.': {
    ipa: '/maɪˈnuːt/',
    note: 'Tính từ (rất nhỏ, chi tiết): nhấn âm 2',
  },
  'resume||n.': {
    ipa: '/ˈrez.ə.meɪ/',
    note: 'Danh từ (CV/sơ yếu lý lịch): 3 âm tiết',
  },
  'resume||v.': {
    ipa: '/rɪˈzuːm/',
    note: 'Động từ (tiếp tục lại): 2 âm tiết, nhấn âm 2',
  },
  'separate||adj.': {
    ipa: '/ˈsep.ɚ.ət/',
    note: 'Tính từ: đuôi /-ət/ (động từ /-eɪt/)',
  },
  'separate||v.': {
    ipa: '/ˈsep.ə.reɪt/',
    note: 'Động từ: đuôi /-eɪt/ (tính từ /-ət/)',
  },
  'duplicate||n.': {
    ipa: '/ˈduː.plə.kət/',
    note: 'Danh/Tính từ: đuôi /-kət/ (động từ /-keɪt/)',
  },
  'duplicate||adj.': {
    ipa: '/ˈduː.plə.kət/',
    note: 'Tính từ: đuôi /-kət/ (động từ /-keɪt/)',
  },
  'duplicate||v.': {
    ipa: '/ˈduː.plə.keɪt/',
    note: 'Động từ: đuôi /-keɪt/ (danh/tính từ /-kət/)',
  },
  'graduate||n.': {
    ipa: '/ˈɡrædʒ.u.ət/',
    note: 'Danh từ: đuôi /-ət/ (động từ /-eɪt/)',
  },
  'graduate||v.': {
    ipa: '/ˈɡrædʒ.u.eɪt/',
    note: 'Động từ: đuôi /-eɪt/ (danh từ /-ət/)',
  },
  'alternate||adj.': {
    ipa: '/ˈɑːl.tɚ.nət/',
    note: 'Tính từ: đuôi /-nət/ (động từ /-neɪt/)',
  },
  'alternate||v.': {
    ipa: '/ˈɑːl.tɚ.neɪt/',
    note: 'Động từ: đuôi /-neɪt/ (tính từ /-nət/)',
  },
  'close||v.': {
    ipa: '/kloʊz/',
    note: 'Động từ (đóng): âm cuối /z/ (tính từ gần /kloʊs/)',
  },
  'close||adj.': {
    ipa: '/kloʊs/',
    note: 'Tính từ (gần): âm cuối /s/ (động từ đóng /kloʊz/)',
  },
  'live||v.': {
    ipa: '/lɪv/',
    note: 'Động từ (sống): nguyên âm ngắn /ɪ/',
  },
  'live||adj.': {
    ipa: '/laɪv/',
    note: 'Tính từ (trực tiếp): nguyên âm đôi /aɪ/',
  },
  'use||v.': {
    ipa: '/juːz/',
    note: 'Động từ: âm cuối /z/ (danh từ /juːs/)',
  },
  'use||n.': {
    ipa: '/juːs/',
    note: 'Danh từ: âm cuối /s/ (động từ /juːz/)',
  },

  // === High-frequency TOEIC core vocabulary (Cambridge US style) ===
  postpone: { ipa: '/poʊstˈpoʊn/' },
  qualified: { ipa: '/ˈkwɑː.lə.faɪd/' },
  complimentary: { ipa: '/ˌkɑːm.pləˈmen.t̬ɚ.i/' },
  discrepancy: { ipa: '/dɪˈskrep.ən.si/' },
  reimburse: { ipa: '/ˌriː.ɪmˈbɝːs/' },
  reimbursement: { ipa: '/ˌriː.ɪmˈbɝːs.mənt/' },
  mandatory: { ipa: '/ˈmæn.də.tɔːr.i/' },
  renovate: { ipa: '/ˈren.ə.veɪt/' },
  renovation: { ipa: '/ˌren.əˈveɪ.ʃən/' },
  tentative: { ipa: '/ˈten.t̬ə.tɪv/' },
  commence: { ipa: '/kəˈmens/' },
  prior: { ipa: '/ˈpraɪ.ɚ/' },
  itinerary: { ipa: '/aɪˈtɪn.ə.rer.i/' },
  adjacent: { ipa: '/əˈdʒeɪ.sənt/' },
  accommodate: { ipa: '/əˈkɑː.mə.deɪt/' },
  accommodation: { ipa: '/əˌkɑː.məˈdeɪ.ʃən/' },
  expedite: { ipa: '/ˈek.spə.daɪt/' },
  eligible: { ipa: '/ˈel.ə.dʒə.bəl/' },
  significantly: { ipa: '/sɪɡˈnɪf.ə.kənt.li/' },
  schedule: { ipa: '/ˈskedʒ.uːl/' },
  invoice: { ipa: '/ˈɪn.vɔɪs/' },
  brochure: { ipa: '/broʊˈʃʊr/' },
  receipt: { ipa: '/rɪˈsiːt/', note: 'Chữ p bị câm' },
  proposal: { ipa: '/prəˈpoʊ.zəl/' },
  deadline: { ipa: '/ˈded.laɪn/' },
  maintenance: { ipa: '/ˈmeɪn.tən.əns/' },
  registration: { ipa: '/ˌredʒ.əˈstreɪ.ʃən/' },
  conference: { ipa: '/ˈkɑːn.fɚ.əns/' },
  supervisor: { ipa: '/ˈsuː.pɚ.vaɪ.zɚ/' },
  colleague: { ipa: '/ˈkɑː.liːɡ/' },
  negotiate: { ipa: '/nəˈɡoʊ.ʃi.eɪt/' },
  authorize: { ipa: '/ˈɑː.θɚ.aɪz/' },
  guarantee: { ipa: '/ˌɡer.ənˈtiː/' },
  implement: { ipa: '/ˈɪm.plə.ment/' },
  submit: { ipa: '/səbˈmɪt/' },
  notify: { ipa: '/ˈnoʊ.t̬ə.faɪ/' },
  confirm: { ipa: '/kənˈfɝːm/' },
  reserve: { ipa: '/rɪˈzɝːv/' },
  reservation: { ipa: '/ˌrez.ɚˈveɪ.ʃən/' },
  available: { ipa: '/əˈveɪ.lə.bəl/' },
  frequently: { ipa: '/ˈfriː.kwənt.li/' },
  approximately: { ipa: '/əˈprɑːk.sə.mət.li/' },
  convenient: { ipa: '/kənˈviː.ni.ənt/' },
  executive: { ipa: '/ɪɡˈzek.jə.t̬ɪv/' },
  department: { ipa: '/dɪˈpɑːrt.mənt/' },
  inventory: { ipa: '/ˈɪn.vən.tɔːr.i/' },
  warehouse: { ipa: '/ˈwer.haʊs/' },
  merchandise: { ipa: '/ˈmɝː.tʃən.daɪz/' },
  warranty: { ipa: '/ˈwɔːr.ən.t̬i/' },
  compliance: { ipa: '/kəmˈplaɪ.əns/' },
  curriculum: { ipa: '/kəˈrɪk.jə.ləm/' },
  personnel: { ipa: '/ˌpɝː.sənˈel/' },
  committee: { ipa: '/kəˈmɪt̬.i/' },
  questionnaire: { ipa: '/ˌkwes.tʃəˈner/' },
  document: { ipa: '/ˈdɑː.kjə.mənt/' },
  strategy: { ipa: '/ˈstræt̬.ə.dʒi/' },
  alternative: { ipa: '/ɑːlˈtɝː.nə.t̬ɪv/' },
  essential: { ipa: '/ɪˈsen.ʃəl/' },
  reliable: { ipa: '/rɪˈlaɪ.ə.bəl/' },
  efficient: { ipa: '/ɪˈfɪʃ.ənt/' },
  permanent: { ipa: '/ˈpɝː.mə.nənt/' },
  temporary: { ipa: '/ˈtem.pə.rer.i/' },
  annual: { ipa: '/ˈæn.ju.əl/' },
  quarterly: { ipa: '/ˈkwɔːr.t̬ɚ.li/' },
  budget: { ipa: '/ˈbʌdʒ.ɪt/' },
  revenue: { ipa: '/ˈrev.ə.nuː/' },
  expense: { ipa: '/ɪkˈspens/' },
  profit: { ipa: '/ˈprɑː.fɪt/' },
  shipment: { ipa: '/ˈʃɪp.mənt/' },
  delivery: { ipa: '/dɪˈlɪv.ɚ.i/' },
  vendor: { ipa: '/ˈven.dɚ/' },
  supplier: { ipa: '/səˈplaɪ.ɚ/' },
  client: { ipa: '/ˈklaɪ.ənt/' },
  customer: { ipa: '/ˈkʌs.tə.mɚ/' },
  candidate: { ipa: '/ˈkæn.də.dət/' },
  applicant: { ipa: '/ˈæp.lə.kənt/' },
  orientation: { ipa: '/ˌɔːr.i.enˈteɪ.ʃən/' },
  promotion: { ipa: '/prəˈmoʊ.ʃən/' },
  resignation: { ipa: '/ˌrez.ɪɡˈneɪ.ʃən/' },
  retirement: { ipa: '/rɪˈtaɪr.mənt/' },
  benefit: { ipa: '/ˈben.ə.fɪt/' },
  allowance: { ipa: '/əˈlaʊ.əns/' },
  policy: { ipa: '/ˈpɑː.lə.si/' },
  procedure: { ipa: '/prəˈsiː.dʒɚ/' },
  guideline: { ipa: '/ˈɡaɪd.laɪn/' },
  regulation: { ipa: '/ˌreɡ.jəˈleɪ.ʃən/' },
  inspection: { ipa: '/ɪnˈspek.ʃən/' },
  facility: { ipa: '/fəˈsɪl.ə.t̬i/' },
  equipment: { ipa: '/ɪˈkwɪp.mənt/' },
  appliance: { ipa: '/əˈplaɪ.əns/' },
  component: { ipa: '/kəmˈpoʊ.nənt/' },
  manufacturing: { ipa: '/ˌmæn.jəˈfæk.tʃɚ.ɪŋ/' },
  construction: { ipa: '/kənˈstrʌk.ʃən/' },
  architect: { ipa: '/ˈɑːr.kə.tekt/' },
  installation: { ipa: '/ˌɪn.stəˈleɪ.ʃən/' },
  subscription: { ipa: '/səbˈskrɪp.ʃən/' },
  membership: { ipa: '/ˈmem.bɚ.ʃɪp/' },
  cancellation: { ipa: '/ˌkæn.səlˈeɪ.ʃən/' },
  destination: { ipa: '/ˌdes.təˈneɪ.ʃən/' },
  departure: { ipa: '/dɪˈpɑːr.tʃɚ/' },
  arrival: { ipa: '/əˈraɪ.vəl/' },
  passenger: { ipa: '/ˈpæs.ən.dʒɚ/' },
  boarding: { ipa: '/ˈbɔːr.dɪŋ/' },
  banquet: { ipa: '/ˈbæŋ.kwət/' },
  catering: { ipa: '/ˈkeɪ.t̬ɚ.ɪŋ/' },
  beverage: { ipa: '/ˈbev.ɚ.ɪdʒ/' },
  refreshment: { ipa: '/rɪˈfreʃ.mənt/' },
  exhibition: { ipa: '/ˌek.səˈbɪʃ.ən/' },
  seminar: { ipa: '/ˈsem.ə.nɑːr/' },
  workshop: { ipa: '/ˈwɝːk.ʃɑːp/' },
  agenda: { ipa: '/əˈdʒen.də/' },
  summary: { ipa: '/ˈsʌm.ɚ.i/' },
  clarify: { ipa: '/ˈkler.ə.faɪ/' },
  verify: { ipa: '/ˈver.ə.faɪ/' },
  distribute: { ipa: '/dɪˈstrɪb.juːt/' },
  circulate: { ipa: '/ˈsɝː.kjə.leɪt/' },
  correspondence: { ipa: '/ˌkɔːr.əˈspɑːn.dəns/' },
  inquiry: { ipa: '/ɪnˈkwaɪr.i/' },
  complaint: { ipa: '/kəmˈpleɪnt/' },
  apology: { ipa: '/əˈpɑː.lə.dʒi/' },
  compensation: { ipa: '/ˌkɑːm.pənˈseɪ.ʃən/' },
  voucher: { ipa: '/ˈvaʊ.tʃɚ/' },
  coupon: { ipa: '/ˈkuː.pɑːn/' },
  affordable: { ipa: '/əˈfɔːr.də.bəl/' },
  substantial: { ipa: '/səbˈstæn.ʃəl/' },
  considerable: { ipa: '/kənˈsɪd.ɚ.ə.bəl/' },
  sufficient: { ipa: '/səˈfɪʃ.ənt/' },
  adequate: { ipa: '/ˈæd.ə.kwət/' },
  comprehensive: { ipa: '/ˌkɑːm.prəˈhen.sɪv/' },
  thorough: { ipa: '/ˈθɝː.oʊ/' },
  accurate: { ipa: '/ˈæk.jɚ.ət/' },
  prompt: { ipa: '/prɑːmpt/' },
  immediate: { ipa: '/ɪˈmiː.di.ət/' },
  consecutive: { ipa: '/kənˈsek.jə.t̬ɪv/' },
  simultaneous: { ipa: '/ˌsaɪ.məlˈteɪ.ni.əs/' },
  anticipate: { ipa: '/ænˈtɪs.ə.peɪt/' },
  collaborate: { ipa: '/kəˈlæb.ə.reɪt/' },
  coordinate: { ipa: '/koʊˈɔːr.də.neɪt/' },
  evaluate: { ipa: '/ɪˈvæl.ju.eɪt/' },
  assess: { ipa: '/əˈses/' },
  revise: { ipa: '/rɪˈvaɪz/' },
  modify: { ipa: '/ˈmɑː.də.faɪ/' },
  renew: { ipa: '/rɪˈnuː/' },
  extend: { ipa: '/ɪkˈstend/' },
  cancel: { ipa: '/ˈkæn.səl/' },
  withdraw: { ipa: '/wɪðˈdrɑː/' },
  acquire: { ipa: '/əˈkwaɪr/' },
  obtain: { ipa: '/əbˈteɪn/' },
  retrieve: { ipa: '/rɪˈtriːv/' },
  retain: { ipa: '/rɪˈteɪn/' },
  maintain: { ipa: '/meɪnˈteɪn/' },
  sustain: { ipa: '/səˈsteɪn/' },
  enhance: { ipa: '/ɪnˈhæns/' },
  expand: { ipa: '/ɪkˈspænd/' },
  reduce: { ipa: '/rɪˈduːs/' },
  eliminate: { ipa: '/ɪˈlɪm.ə.neɪt/' },
  resolve: { ipa: '/rɪˈzɑːlv/' },
  accomplish: { ipa: '/əˈkɑːm.plɪʃ/' },
  achieve: { ipa: '/əˈtʃiːv/' },
  contribute: { ipa: '/kənˈtrɪb.juːt/' },
  participate: { ipa: '/pɑːrˈtɪs.ə.peɪt/' },
  attend: { ipa: '/əˈtend/' },
  register: { ipa: '/ˈredʒ.ə.stɚ/' },
  enroll: { ipa: '/ɪnˈroʊl/' },
  apply: { ipa: '/əˈplaɪ/' },
  recruit: { ipa: '/rɪˈkruːt/' },
  hire: { ipa: '/haɪr/' },
  appoint: { ipa: '/əˈpɔɪnt/' },
  assign: { ipa: '/əˈsaɪn/' },
  supervise: { ipa: '/ˈsuː.pɚ.vaɪz/' },
  manage: { ipa: '/ˈmæn.ɪdʒ/' },
  operate: { ipa: '/ˈɑː.pə.reɪt/' },
  allocate: { ipa: '/ˈæl.ə.keɪt/' },
  dedicate: { ipa: '/ˈded.ə.keɪt/' },
  specialize: { ipa: '/ˈspeʃ.əl.aɪz/' },
  commute: { ipa: '/kəˈmjuːt/' },
  relocate: { ipa: '/ˌriːˈloʊ.keɪt/' },
  upgrade: { ipa: '/ʌpˈɡreɪd/' },
  initiative: { ipa: '/ɪˈnɪʃ.ə.t̬ɪv/' },
  objective: { ipa: '/əbˈdʒek.tɪv/' },
  priority: { ipa: '/praɪˈɔːr.ə.t̬i/' },
  opportunity: { ipa: '/ˌɑː.pɚˈtuː.nə.t̬i/' },
  obligation: { ipa: '/ˌɑː.bləˈɡeɪ.ʃən/' },
  responsibility: { ipa: '/rɪˌspɑːn.səˈbɪl.ə.t̬i/' },
  permission: { ipa: '/pɚˈmɪʃ.ən/' },
  approval: { ipa: '/əˈpruː.vəl/' },
  signature: { ipa: '/ˈsɪɡ.nə.tʃɚ/' },
  certificate: { ipa: '/sɚˈtɪf.ə.kət/' },
  qualification: { ipa: '/ˌkwɑː.lə.fəˈkeɪ.ʃən/' },
  credential: { ipa: '/krəˈden.ʃəl/' },
  expertise: { ipa: '/ˌek.spɝːˈtiːz/' },
  proficiency: { ipa: '/prəˈfɪʃ.ən.si/' },
  collocation: { ipa: '/ˌkɑː.ləˈkeɪ.ʃən/' },
  reschedule: { ipa: '/ˌriːˈskedʒ.uːl/' },
  postponement: { ipa: '/poʊstˈpoʊn.mənt/' },
  refunded: { ipa: '/rɪˈfʌn.dɪd/' },
  pending: { ipa: '/ˈpen.dɪŋ/' },
  overdue: { ipa: '/ˌoʊ.vɚˈduː/' },
  unanimous: { ipa: '/juːˈnæn.ə.məs/' },
  unprecedented: { ipa: '/ʌnˈpres.ə.den.t̬ɪd/' },
  lucrative: { ipa: '/ˈluː.krə.tɪv/' },
  prohibitive: { ipa: '/prəˈhɪb.ə.t̬ɪv/' },
  vulnerable: { ipa: '/ˈvʌl.nɚ.ə.bəl/' },
  versatile: { ipa: '/ˈvɝː.sə.t̬əl/' },
  stringent: { ipa: '/ˈstrɪn.dʒənt/' },
  feasible: { ipa: '/ˈfiː.zə.bəl/' },
  plausible: { ipa: '/ˈplɑː.zə.bəl/' },
  obsolete: { ipa: '/ˌɑːb.səˈliːt/' },
  durable: { ipa: '/ˈdʊr.ə.bəl/' },
  fragile: { ipa: '/ˈfrædʒ.əl/' },
  spacious: { ipa: '/ˈspeɪ.ʃəs/' },
  prestigious: { ipa: '/preˈstɪdʒ.əs/' },
  reputable: { ipa: '/ˈrep.jə.t̬ə.bəl/' },
  dedicated: { ipa: '/ˈded.ə.keɪ.t̬ɪd/' },
  renowned: { ipa: '/rɪˈnaʊnd/' },
  subsequent: { ipa: '/ˈsʌb.sə.kwənt/' },
  preliminary: { ipa: '/prɪˈlɪm.ə.ner.i/' },
  cumulative: { ipa: '/ˈkjuː.mjə.lə.t̬ɪv/' },
  consecutive_days: { ipa: '/kənˈsek.jə.t̬ɪv deɪz/' },
  // Common function words for multi-word phrase composition
  to: { ipa: '/tuː/' },
  of: { ipa: '/əv/' },
  in: { ipa: '/ɪn/' },
  on: { ipa: '/ɑːn/' },
  at: { ipa: '/æt/' },
  for: { ipa: '/fɔːr/' },
  with: { ipa: '/wɪð/' },
  by: { ipa: '/baɪ/' },
  from: { ipa: '/frəm/' },
  out: { ipa: '/aʊt/' },
  up: { ipa: '/ʌp/' },
  down: { ipa: '/daʊn/' },
  off: { ipa: '/ɔːf/' },
  the: { ipa: '/ðə/' },
  a: { ipa: '/ə/' },
  an: { ipa: '/æn/' },
  be: { ipa: '/biː/' },
  make: { ipa: '/meɪk/' },
  take: { ipa: '/teɪk/' },
  carry: { ipa: '/ˈker.i/' },
  put: { ipa: '/pʊt/' },
  set: { ipa: '/set/' },
  turn: { ipa: '/tɝːn/' },
  get: { ipa: '/ɡet/' },
  call: { ipa: '/kɔːl/' },
  look: { ipa: '/lʊk/' },
  keep: { ipa: '/kiːp/' },
  run: { ipa: '/rʌn/' },
  fill: { ipa: '/fɪl/' },
  hand: { ipa: '/hænd/' },
  bring: { ipa: '/brɪŋ/' },
  come: { ipa: '/kʌm/' },
  go: { ipa: '/ɡoʊ/' },
  place: { ipa: '/pleɪs/' },
  check: { ipa: '/tʃek/' },
  charge: { ipa: '/tʃɑːrdʒ/' },
  due: { ipa: '/duː/' },
  accordance: { ipa: '/əˈkɔːr.dəns/' },
  advance: { ipa: '/ədˈvæns/' },
  touch: { ipa: '/tʌtʃ/' },
  order: { ipa: '/ˈɔːr.dɚ/' },
};

const freeIpaCache = new Map<string, FreeIpaResult>();

function normalizePosKey(pos: string): PosKey {
  const first = pos.split(/[,/;]/)[0] ?? '';
  const p = first.trim().toLowerCase();
  if (!p) return 'default';
  if (p === 'n.' || p === 'n' || p.startsWith('noun') || p.includes('danh')) return 'n.';
  if (p === 'v.' || p === 'v' || p.startsWith('verb') || p.includes('động')) return 'v.';
  if (p === 'adj.' || p === 'adj' || p.startsWith('adjective') || p.includes('tính')) return 'adj.';
  if (p === 'adv.' || p === 'adv' || p.startsWith('adverb') || p.includes('trạng')) return 'adv.';
  return 'default';
}

function posToDictionaryApiLabel(posKey: PosKey): string | null {
  switch (posKey) {
    case 'n.':
      return 'noun';
    case 'v.':
      return 'verb';
    case 'adj.':
      return 'adjective';
    case 'adv.':
      return 'adverb';
    default:
      return null;
  }
}

export function normalizeToCambridgeUs(raw: string): string {
  let s = raw.trim();
  if (!s) return '';
  s = s.replace(/^\/+|\/+$/g, '').replace(/^\[+|\]+$/g, '').trim();
  // Gently shift common British / CMU forms toward Cambridge US conventions
  s = s
    .replace(/ɹ/g, 'r')
    .replace(/ɛ/g, 'e')
    .replace(/əʊ/g, 'oʊ')
    .replace(/ɜːr/g, 'ɝː')
    .replace(/ɜr/g, 'ɝː')
    .replace(/ər(?=[.\sˌˈ]|$|[ptkfsʃtʃθbdgvzʒdʒmnŋlrwj])/g, 'ɚ')
    .replace(/\s+/g, ' ')
    .trim();
  return s ? `/${s}/` : '';
}

function stripSlashes(ipa: string): string {
  return ipa.trim().replace(/^\/+|\/+$/g, '').trim();
}

function lookupLocalSingle(word: string, posKey: PosKey): LocalEntry | null {
  if (posKey !== 'default') {
    const exactPos = LOCAL_US_IPA[`${word}||${posKey}`];
    if (exactPos) return exactPos;
  }
  const plain = LOCAL_US_IPA[word];
  if (plain) return plain;
  // Soft fallback for heteronyms when user hasn't picked a POS yet
  if (posKey === 'default') {
    return (
      LOCAL_US_IPA[`${word}||n.`] ||
      LOCAL_US_IPA[`${word}||v.`] ||
      LOCAL_US_IPA[`${word}||adj.`] ||
      null
    );
  }
  return null;
}

interface DictionaryApiPhonetic {
  text?: string;
  audio?: string;
}

interface DictionaryApiMeaning {
  partOfSpeech?: string;
}

interface DictionaryApiEntry {
  phonetic?: string;
  phonetics?: DictionaryApiPhonetic[];
  meanings?: DictionaryApiMeaning[];
}

function pickUsPhonetic(entry: DictionaryApiEntry): { text: string; isUs: boolean } | null {
  const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
  const usWithText = phonetics.find(
    (p) => p.text?.trim() && typeof p.audio === 'string' && /-us\b|\/us\//i.test(p.audio)
  );
  if (usWithText?.text) {
    return { text: usWithText.text, isUs: true };
  }
  const anyWithText = phonetics.find((p) => p.text?.trim());
  if (anyWithText?.text) {
    return { text: anyWithText.text, isUs: false };
  }
  if (entry.phonetic?.trim()) {
    return { text: entry.phonetic, isUs: false };
  }
  return null;
}

async function fetchDictionaryApi(
  word: string,
  posKey: PosKey,
  signal?: AbortSignal
): Promise<{ ipa: string; isUs: boolean; posMatched: boolean } | null> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data) || data.length === 0) return null;

  const entries = data as DictionaryApiEntry[];
  const targetPos = posToDictionaryApiLabel(posKey);

  // Prefer an entry matching the requested partOfSpeech that also has a phonetic transcription
  let chosen: { text: string; isUs: boolean } | null = null;
  let posMatched = false;

  if (targetPos) {
    for (const entry of entries) {
      const hasPos = entry.meanings?.some(
        (m) => m.partOfSpeech?.toLowerCase() === targetPos
      );
      if (hasPos) {
        const ph = pickUsPhonetic(entry);
        if (ph) {
          chosen = ph;
          posMatched = true;
          if (ph.isUs) break;
        }
      }
    }
  }

  if (!chosen) {
    for (const entry of entries) {
      const ph = pickUsPhonetic(entry);
      if (ph) {
        chosen = ph;
        if (ph.isUs) break;
      }
    }
  }

  if (!chosen?.text) return null;
  const normalized = normalizeToCambridgeUs(chosen.text);
  if (!normalized) return null;
  return { ipa: normalized, isUs: chosen.isUs, posMatched };
}

interface DatamuseWord {
  word?: string;
  tags?: string[];
}

async function fetchDatamuseApi(
  word: string,
  signal?: AbortSignal
): Promise<string | null> {
  const url = `https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=pr&ipa=1&max=3`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) return null;

  const exact = (data as DatamuseWord[]).find(
    (item) => item.word?.toLowerCase() === word.toLowerCase()
  );
  const ipaTag = exact?.tags?.find((t) => t.startsWith('ipa_pron:'));
  if (!ipaTag) return null;
  const raw = ipaTag.slice('ipa_pron:'.length).trim();
  if (!raw) return null;
  const normalized = normalizeToCambridgeUs(raw);
  return normalized || null;
}

async function lookupSingleWord(
  word: string,
  posKey: PosKey,
  signal?: AbortSignal
): Promise<FreeIpaResult | null> {
  const lower = word.toLowerCase().trim();
  if (!lower) return null;

  // Tier 1: Local curated Cambridge US dictionary (instant, offline, exact heteronyms)
  const local = lookupLocalSingle(lower, posKey);
  if (local) {
    return {
      ipa: local.ipa,
      source: 'local',
      note: local.note || '',
    };
  }

  // Tier 2: Free Dictionary API (no API key, prefers US audio entries & matching POS)
  try {
    const dictRes = await fetchDictionaryApi(lower, posKey, signal);
    if (dictRes) {
      return {
        ipa: dictRes.ipa,
        source: 'dictionaryapi',
        note: '',
      };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
  }

  // Tier 3: Datamuse API fallback (no API key, CMU US IPA)
  try {
    const dmIpa = await fetchDatamuseApi(lower, signal);
    if (dmIpa) {
      return {
        ipa: dmIpa,
        source: 'datamuse',
        note: '',
      };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
  }

  return null;
}

export async function lookupFreeCambridgeUsIpa(
  word: string,
  pos: string,
  signal?: AbortSignal
): Promise<FreeIpaResult | null> {
  const cleaned = word.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length < 1) return null;

  const posKey = normalizePosKey(pos);
  const cacheKey = `${cleaned}||${posKey}`;
  const cached = freeIpaCache.get(cacheKey);
  if (cached) return cached;

  // Exact single word or exact phrase in local dict
  const tokens = cleaned.split(/\s+/);
  if (tokens.length === 1) {
    const res = await lookupSingleWord(cleaned, posKey, signal);
    if (res) freeIpaCache.set(cacheKey, res);
    return res;
  }

  // Check if whole phrase exists in local map (space or underscore)
  const localPhrase =
    lookupLocalSingle(cleaned, posKey) ||
    lookupLocalSingle(cleaned.replace(/\s+/g, '_'), posKey);
  if (localPhrase) {
    const res: FreeIpaResult = {
      ipa: localPhrase.ipa,
      source: 'local',
      note: localPhrase.note || '',
    };
    freeIpaCache.set(cacheKey, res);
    return res;
  }

  // For short phrases (up to 4 words), look up each word individually and join cleanly
  if (tokens.length <= 4) {
    const parts: string[] = [];
    let bestSource: FreeIpaSource = 'local';
    for (const token of tokens) {
      const cleanToken = token.replace(/^[^a-z'-]+|[^a-z'-]+$/g, '');
      if (!cleanToken) continue;
      const partRes = await lookupSingleWord(cleanToken, 'default', signal);
      if (!partRes) return null;
      parts.push(stripSlashes(partRes.ipa));
      if (partRes.source === 'datamuse') {
        bestSource = 'datamuse';
      } else if (partRes.source === 'dictionaryapi' && bestSource === 'local') {
        bestSource = 'dictionaryapi';
      }
    }
    if (parts.length > 0) {
      const combined: FreeIpaResult = {
        ipa: `/${parts.join(' ')}/`,
        source: bestSource,
        note: '',
      };
      freeIpaCache.set(cacheKey, combined);
      return combined;
    }
  }

  return null;
}
