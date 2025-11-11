# Deployment Guide

## Quick Start with Docker

### Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- 4GB RAM minimum
- 20GB disk space

### Step 1: Clone Repository

```bash
git clone <repository-url>
cd purchaserequisition
```

### Step 2: Configure Environment

Create `.env` file in the project root:

```bash
# Database
DB_PASSWORD=your_secure_password

# JWT
JWT_SECRET=your-jwt-secret-min-32-characters

# SAP B1
SAP_B1_BASE_URL=https://your-sap-server:50000/b1s/v1
SAP_B1_COMPANY_DB=SBODEMOUS
SAP_B1_USERNAME=manager
SAP_B1_PASSWORD=your_sap_password

# Email
EMAIL_HOST=smtp.office365.com
EMAIL_PORT=587
EMAIL_USER=notifications@company.com
EMAIL_PASSWORD=your_email_password
```

### Step 3: Start Services

```bash
docker-compose up -d
```

### Step 4: Verify Deployment

```bash
# Check services
docker-compose ps

# View logs
docker-compose logs -f

# Check backend health
curl http://localhost:3000/health

# Access frontend
open http://localhost
```

### Step 5: Initialize Database

The database schema is automatically created on first startup. To verify:

```bash
docker-compose exec postgres psql -U pruser -d purchase_requisition -c "\dt"
```

## Production Deployment

### Architecture

```
┌─────────────┐     ┌──────────────┐     ┌────────────┐
│   Nginx     │────▶│   Frontend   │────▶│  Backend   │
│  (Reverse   │     │   (React)    │     │  (Node.js) │
│   Proxy)    │     └──────────────┘     └────────────┘
└─────────────┘              │                   │
      │                      │                   │
      │                      ▼                   ▼
      │              ┌───────────────┐   ┌─────────────┐
      └─────────────▶│   PostgreSQL  │   │   SAP B1    │
                     └───────────────┘   └─────────────┘
```

### Step 1: Prepare Server

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Create application directory
sudo mkdir -p /app/purchase-requisition
cd /app/purchase-requisition
```

### Step 2: Configure Nginx (Optional)

If using external Nginx for SSL termination:

```nginx
server {
    listen 443 ssl http2;
    server_name pr.company.com;

    ssl_certificate /etc/ssl/certs/company.crt;
    ssl_certificate_key /etc/ssl/private/company.key;

    # Frontend
    location / {
        proxy_pass http://localhost:80;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Step 3: Setup Backups

```bash
# Create backup script
cat > /app/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR=/backup/purchase-requisition
DATE=$(date +%Y%m%d_%H%M%S)

# Backup database
docker-compose exec -T postgres pg_dump -U pruser purchase_requisition | gzip > $BACKUP_DIR/db_$DATE.sql.gz

# Backup uploads
tar -czf $BACKUP_DIR/uploads_$DATE.tar.gz backend/uploads/

# Keep only last 30 days
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete
EOF

chmod +x /app/backup.sh

# Add to crontab
(crontab -l 2>/dev/null; echo "0 2 * * * /app/backup.sh") | crontab -
```

### Step 4: Monitoring

```bash
# Install monitoring tools
docker run -d \
  --name=prometheus \
  -p 9090:9090 \
  -v /app/prometheus.yml:/etc/prometheus/prometheus.yml \
  prom/prometheus

docker run -d \
  --name=grafana \
  -p 3001:3000 \
  grafana/grafana
```

## CI/CD Pipeline

### GitHub Actions

The project includes automated CI/CD pipeline:

1. **On Pull Request**:
   - Run tests (backend & frontend)
   - Run linters
   - Build Docker images

2. **On Push to Main**:
   - Deploy to production (configure in workflow)

### Manual Deployment

```bash
# Pull latest changes
git pull origin main

# Rebuild and restart
docker-compose down
docker-compose build --no-cache
docker-compose up -d

# Verify
docker-compose ps
docker-compose logs -f
```

## Scaling

### Horizontal Scaling

```yaml
# docker-compose.override.yml
version: '3.8'
services:
  backend:
    deploy:
      replicas: 3

  frontend:
    deploy:
      replicas: 2
```

### Load Balancer

```nginx
upstream backend {
    server backend1:3000;
    server backend2:3000;
    server backend3:3000;
}

server {
    location /api {
        proxy_pass http://backend;
    }
}
```

## Database Migration

### Backup Before Migration

```bash
docker-compose exec postgres pg_dump -U pruser purchase_requisition > backup.sql
```

### Apply Migrations

```bash
docker-compose exec postgres psql -U pruser -d purchase_requisition < migration.sql
```

## Troubleshooting

### Container Won't Start

```bash
# Check logs
docker-compose logs backend

# Inspect container
docker-compose exec backend sh

# Check environment
docker-compose exec backend env
```

### Database Connection Issues

```bash
# Test connection
docker-compose exec backend node -e "const pg = require('pg'); const pool = new pg.Pool({host:'postgres',database:'purchase_requisition',user:'pruser',password:'changeme'}); pool.query('SELECT NOW()').then(console.log).catch(console.error)"
```

### Performance Issues

```bash
# Check resource usage
docker stats

# Scale up
docker-compose up -d --scale backend=3

# Check database connections
docker-compose exec postgres psql -U pruser -d purchase_requisition -c "SELECT count(*) FROM pg_stat_activity;"
```

## Security Checklist

- [ ] Change all default passwords
- [ ] Enable HTTPS/SSL
- [ ] Configure firewall rules
- [ ] Set up regular backups
- [ ] Enable audit logging
- [ ] Update JWT secrets
- [ ] Configure rate limiting
- [ ] Set up monitoring alerts
- [ ] Regular security updates
- [ ] Restrict database access

## Maintenance

### Regular Tasks

1. **Daily**
   - Check logs for errors
   - Monitor disk space
   - Verify backups

2. **Weekly**
   - Review user access
   - Check performance metrics
   - Update dependencies

3. **Monthly**
   - Security patches
   - Database optimization
   - Audit log review

### Updates

```bash
# Pull latest images
docker-compose pull

# Restart with new images
docker-compose up -d

# Clean old images
docker image prune -a
```

## Rollback Procedure

```bash
# Stop current version
docker-compose down

# Restore database
cat backup.sql | docker-compose exec -T postgres psql -U pruser purchase_requisition

# Checkout previous version
git checkout <previous-commit>

# Rebuild and start
docker-compose up -d --build
```

---

For more information, see:
- [User Management](./USER_MANAGEMENT.md)
- [API Documentation](./API.md)
- [README](../README.md)
