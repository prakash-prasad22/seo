-- Prisma migrate dev needs permission to create a shadow database
GRANT ALL PRIVILEGES ON *.* TO 'tsr'@'%';
FLUSH PRIVILEGES;
