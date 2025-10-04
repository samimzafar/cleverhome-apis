# 🏠 Clever Home Backend API

This is the backend service for **Clever Home**, built with **Node.js (TypeScript)** using **Domain-Driven Design**, **Prisma ORM**, **JWT Auth**, and **AWS S3** for file storage.

---

## 🚀 Features

- ✅ User registration with OTP email verification
- ✅ JWT-based authentication
- ✅ Secure password setup & login
- ✅ Forgot password via OTP flow
- ✅ Profile update with:
  - First name
  - Last name
  - Profile image (uploaded to AWS S3)
- ✅ AWS SDK v3 for S3 uploads
- ✅ Form validation with **Zod**
- ✅ Custom error handling and middleware

---

## 🛠 Tech Stack

| Layer         | Tech                     |
|---------------|--------------------------|
| Language      | TypeScript (Node.js)     |
| ORM           | Prisma + PostgreSQL      |
| Auth          | JWT                      |
| File Uploads  | AWS S3 (SDK v3) + Multer |
| Validation    | Zod                      |
| Architecture  | Domain-Driven Design     |
| Emails        | Nodemailer + Gmail SMTP  |

---

## 📁 Project Structure

\`\`\`
src/
├── application/         # Use Cases
├── config/              # Prisma, AWS, JWT, Multer
├── domain/              # Interfaces and entities
├── infrastructure/      # Prisma repos, DB layer
├── interfaces/
│   └── http/            # Controllers and routes
├── middleware/          # JWT auth middleware
├── services/            # Email service
├── utils/               # S3 uploader
└── server.ts            # App entry point
\`\`\`

---

## 📦 Installation

\`\`\`bash
git clone https://github.com/your-username/clever-home-api.git
cd clever-home-api
npm install
\`\`\`

---

## ⚙️ Environment Setup

Create a `.env` file based on the following:

\`\`\`env
# Server
PORT=3000
JWT_SECRET=super-secret-key

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/cleverhome

# AWS S3
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
AWS_REGION=your_region
AWS_S3_BUCKET_NAME=your_bucket_name

# Email (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
FROM_EMAIL=your_email@gmail.com
\`\`\`

---

## 🧪 Running the App

\`\`\`bash
npx prisma migrate dev --name init
npx prisma generate
npm run dev
\`\`\`

---

## 📮 API Endpoints

### 🔐 Auth

| Method | Endpoint                         | Description                 |
|--------|----------------------------------|-----------------------------|
| POST   | \`/auth/register/request-otp\`     | Request OTP to register     |
| POST   | \`/auth/register/verify-otp\`      | Verify OTP + get JWT        |
| POST   | \`/auth/register/set-password\`    | Set password (JWT required) |
| POST   | \`/auth/login\`                    | Login user                  |
| POST   | \`/auth/forgot-password\`          | Request OTP to reset pass   |
| POST   | \`/auth/forgot-password/verify\`   | Verify OTP + get JWT        |
| POST   | \`/auth/forgot-password/reset\`    | Set new password (JWT)      |

---

### 👤 Profile

| Method | Endpoint              | Description          |
|--------|-----------------------|----------------------|
| PUT    | \`/profile/update\`     | Update profile info  |

**Headers:** \`Authorization: Bearer <token>\`  
**FormData:** \`firstName\`, \`lastName\`, \`profileImage\`

---

## 🧪 Test the Profile Upload

Use the included HTML form or Postman:

\`\`\`bash
http://localhost:3000/profile/update
\`\`\`

Upload:
- firstName
- lastName
- profileImage (file)
- JWT token in Authorization header

---

## 🔒 Security Notes

- All endpoints except OTP/email require valid JWT
- Passwords are hashed with bcrypt
- S3 bucket ACLs avoided (secure config with bucket policies)

---

## ✨ Credits

Developed by [@Build Me App](rohan@buildmeapp.io)

Built with ❤️ using clean architecture, testability, and scalability in mind.

---

## 📬 License

MIT License