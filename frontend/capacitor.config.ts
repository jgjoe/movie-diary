import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.jgjoe.diaryfilm',
  appName: '오늘극장',
  webDir: 'dist',
  server: { androidScheme: 'https', hostname: 'localhost' },
  android: { allowMixedContent: false },
  plugins: {
    CapacitorHttp: { enabled: false },
    SystemBars: { insetsHandling: 'native' },
  },
}

export default config
