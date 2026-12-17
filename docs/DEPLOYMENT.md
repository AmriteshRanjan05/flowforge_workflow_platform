# Deployment Guide — FlowForge

## 1. Local Development (Planned for Phase 1+)
- Docker Compose will run MySQL 8 (`mysql:8.4` / `8.0`) on a local port with persistent volume and healthcheck.
- Backend runs via `npm run dev` (`tsx watch`) with `DATABASE_URL` in `backend/.env` (never committed).
- Frontend runs via `npm run dev` (`vite`) proxying or calling `VITE_API_BASE_URL`.

## 2. Production / AWS Reference Architecture (Planned for Phase 9)
- **Compute:** Containerized Express API on AWS ECS Fargate (or EC2 + Docker) behind an Application Load Balancer (HTTPS via ACM).
- **Database:** Amazon RDS for MySQL (Multi-AZ in production, private subnet, automated backups).
- **Frontend:** Static Vite build hosted on S3 + CloudFront (or served behind CDN).
- **Secrets:** AWS Secrets Manager / SSM Parameter Store injected into environment variables.
- **Note:** No AWS resources have been provisioned or deployed yet; do not claim live deployment until verified.
