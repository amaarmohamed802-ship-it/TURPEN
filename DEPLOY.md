# Render deployment

1. Upload the contents of this folder to a Git repository.
2. Create a Render Web Service connected to the repository.
3. Use Node runtime, build command `node --version`, start command `node server.cjs`.
4. Set NODE_VERSION to 24, HOST to 0.0.0.0, and TURPEN_ADMIN_PASSWORD to a long unique password.
5. Attach a persistent disk mounted at /var/data on a paid service. Set TURPEN_DB_PATH to /var/data/store.sqlite.
6. Deploy and open the provided HTTPS URL.

The demo HTML is separate and does not share orders with the server. This starter needs production review before processing real customer data or payments. Cash on delivery is the only implemented payment method. Keep backups of the database.
