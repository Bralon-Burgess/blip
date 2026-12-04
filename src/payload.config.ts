import path from 'path'
import { buildConfig } from 'payload'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { en as adminLanguage } from '@payloadcms/translations/languages/en'
import { fileURLToPath } from 'url'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Folders } from './collections/Folders'
import { Tags } from './collections/Tags'
import { RubricScores } from './collections/RubricScores'
import { StudyAttempts } from './collections/StudyAttempts'
import { TopicSuggestions } from './collections/TopicSuggestions'
import { Users } from './collections/Users'
import { sqliteAdapter } from '@payloadcms/db-sqlite'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || 'blip-local-development-secret-key-98765',
  admin: {
    user: Admins.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en: adminLanguage },
  },
  collections: [Admins, Media, Folders, Tags, Users, StudyAttempts, RubricScores, TopicSuggestions],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  localization: {
    locales: [{ code: 'en', label: 'English' }],
    fallback: true,
    defaultLocale: 'en',
  },
  plugins: [mcpPlugin({})],
  db: sqliteAdapter({
    push: true,
    client: {
      url: process.env.DATABASE_URL || process.env.DATABASE_URI || 'file:./payload.db',
    },
  }),
})
