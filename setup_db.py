import sqlite3
from werkzeug.security import generate_password_hash
import os

DB_NAME = "phes.db"

def init_db():
    if os.path.exists(DB_NAME):
        os.remove(DB_NAME) # Clean slate for schema update
        print("Removed old database.")

    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    
    # Users
    c.execute('''
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user'
        )
    ''')

    # Listings (Updated 'image' to 'images')
    c.execute('''
        CREATE TABLE listings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            price TEXT NOT NULL,
            location TEXT NOT NULL,
            type TEXT,
            images TEXT, -- Comma separated paths
            beds INTEGER,
            baths INTEGER,
            status TEXT DEFAULT 'active',
            description TEXT
        )
    ''')

    # Settings (New)
    c.execute('''
        CREATE TABLE settings (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    ''')

    # Seed Admin
    admin_email = "admin@valaslim.com"
    password_hash = generate_password_hash("Luxury2026!")
    c.execute('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)', 
              (admin_email, password_hash, 'admin'))
    
    # Seed Default Phone
    c.execute("INSERT INTO settings (key, value) VALUES ('agent_phone', '08123492833')")

    conn.commit()
    conn.close()
    print("Database re-initialized with new schema.")

if __name__ == "__main__":
    init_db()
