import 'dotenv/config'
import { createApp } from './app.js'

const port = Number(process.env.PORT) || 3001
const isProduction = process.env.NODE_ENV === 'production'

if (!process.env.JWT_SECRET) {
  if (isProduction) {
    console.error('JWT_SECRET es obligatorio en producción.')
    process.exit(1)
  }
  console.warn('JWT_SECRET no está definido. Configúralo en backend/.env')
}

if (isProduction && !process.env.DATABASE_URL) {
  console.error('DATABASE_URL es obligatorio en producción.')
  process.exit(1)
}

const app = createApp()

app.listen(port, '0.0.0.0', () => {
  console.log(`API lista en el puerto ${port}`)
})
