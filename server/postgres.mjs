export function poolOptions(value) {
  // URL parsing errors include their input, which can contain the database password.
  const url = value && URL.canParse(value) && new URL(value)
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname || url.hostname.includes('%')) {
    throw new Error('DATABASE_URL debe ser una URL válida de PostgreSQL con servidor TCP.')
  }
  // pg parses the URL last. In particular, sslmode can override an explicit ssl object.
  url.search = ''
  url.hash = ''
  return {
    connectionString: url.href,
    ssl: { rejectUnauthorized: true, minVersion: 'TLSv1.2' },
    max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000, query_timeout: 12000,
  }
}
