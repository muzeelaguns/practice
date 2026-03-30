from flask import Flask, request, jsonify, send_from_directory, session
import sqlite3
from werkzeug.security import check_password_hash
from werkzeug.utils import secure_filename
from flask_cors import CORS
import os
import time

app = Flask(__name__, static_url_path='', static_folder='.')
CORS(app, supports_credentials=True) # Enable Cross-Origin requests
app.secret_key = 'SUPER_SECRET_KEY_FOR_DEMO'
DB_NAME = "phes.db"
UPLOAD_FOLDER = 'uploads'

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

# --- Auth ---
@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    print(f"Login attempt for: {data.get('email')}")
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE email = ?', (data.get('email'),)).fetchone()
    conn.close()
    if user and check_password_hash(user['password_hash'], data.get('password')):
        session['user_id'] = user['id']
        session['role'] = user['role']
        return jsonify({'success': True, 'role': user['role']})
    return jsonify({'success': False, 'message': 'Invalid credentials'}), 401

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True})

# --- Settings ---
@app.route('/api/settings', methods=['GET', 'POST'])
def settings():
    conn = get_db_connection()
    if request.method == 'GET':
        row = conn.execute("SELECT value FROM settings WHERE key = 'agent_phone'").fetchone()
        conn.close()
        return jsonify({'agent_phone': row['value'] if row else ''})
    
    if session.get('role') != 'admin':
        return jsonify({'error': 'Unauthorized'}), 403
        
    data = request.json
    conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('agent_phone', ?)", (data['phone'],))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# --- Listings ---
@app.route('/api/listings', methods=['GET', 'POST'])
def listings():
    conn = get_db_connection()
    if request.method == 'GET':
        listings = conn.execute('SELECT * FROM listings').fetchall()
        conn.close()
        # Convert row to dict
        data = []
        for l in listings:
            item = dict(l)
            # Handle images
            item['images'] = item['images'].split(',') if item['images'] else []
            data.append(item)
        return jsonify(data)

    # POST (Create)
    if session.get('role') != 'admin':
        return jsonify({'error': 'Unauthorized'}), 403

    # Handle Multipart Form
    title = request.form.get('title')
    price = request.form.get('price')
    location = request.form.get('location')
    beds = request.form.get('beds')
    baths = request.form.get('baths')
    desc = request.form.get('desc')
    
    # Handle Images
    files = request.files.getlist('images')
    image_paths = []
    for file in files:
        if file.filename:
            filename = secure_filename(file.filename)
            # Add timestamp to avoid collisions
            unique_name = f"{int(time.time())}_{filename}"
            file.save(os.path.join(UPLOAD_FOLDER, unique_name))
            image_paths.append(f"/uploads/{unique_name}")
            
    # If no images uploaded, use placeholder
    if not image_paths:
        image_paths = ["https://images.unsplash.com/photo-1600585154340-be6161a56a0c?ixlib=rb-1.2.1"]

    conn.execute('''
        INSERT INTO listings (title, price, location, type, beds, baths, description, images, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, price, location, 'House', beds, baths, desc, ",".join(image_paths), 'active'))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/listings/<int:id>', methods=['PUT', 'DELETE'])
def manage_listing(id):
    if session.get('role') != 'admin':
        return jsonify({'error': 'Unauthorized'}), 403
    
    conn = get_db_connection()
    
    if request.method == 'DELETE':
        conn.execute('DELETE FROM listings WHERE id = ?', (id,))
        conn.commit()
        conn.close()
        return jsonify({'success': True})

    if request.method == 'PUT':
        data = request.json
        # Only update specific fields for now (Price/Status/Title)
        conn.execute('''
            UPDATE listings SET title=?, price=?, location=?, beds=?, baths=?, description=?
            WHERE id=?
        ''', (data['title'], data['price'], data['location'], data['beds'], data['baths'], data['desc'], id))
        conn.commit()
        conn.close()
        return jsonify({'success': True})

@app.route('/api/listings/<int:id>/toggle', methods=['POST'])
def toggle_status(id):
    if session.get('role') != 'admin':
        return jsonify({'error': 'Unauthorized'}), 403
    
    conn = get_db_connection()
    l = conn.execute('SELECT status FROM listings WHERE id = ?', (id,)).fetchone()
    if l:
        new_stat = 'sold' if l['status'] == 'active' else 'active'
        conn.execute('UPDATE listings SET status = ? WHERE id = ?', (new_stat, id))
        conn.commit()
    conn.close()
    return jsonify({'success': True})

if __name__ == '__main__':
    print("Serving on http://127.0.0.1:5000")
    app.run(debug=True, port=5000)
