import 'dotenv/config'
import { createApp } from './app.js'

const port = process.env.PORT || 3001

if (!process.env.JWT_SECRET) {
  console.warn('JWT_SECRET no está definido. Configúralo en backend/.env')
}

const app = createApp()

app.listen(port, () => {
  console.log(`API lista en http://localhost:${port}`)
})
