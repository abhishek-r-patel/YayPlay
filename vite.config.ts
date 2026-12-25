import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export function validateTestProjectUrl(value: string | undefined): void {
  if (value !== 'https://bvfowszswkvmiglwplrg.supabase.co') {
    throw new Error('Test mode requires the approved disposable Supabase project.')
  }
}

export default defineConfig(({ mode }) => {
  if (mode === 'testdb') validateTestProjectUrl(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL)
  return { plugins: [react(), tailwindcss()] }
})
