// Supabase의 Project URL과 publishable 키. 브라우저에 공개되는 값이며 데이터는 RLS로 보호된다.
// secret / service_role 키는 절대 여기에 넣지 않는다. (환경 변수는 화면 테스트에서만 쓴다)
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://hprirafaepinrozplhnk.supabase.co'
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_Xk6IlRiSrzFRY8wanRS_jA_pFU8pD-K'
