import os
from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

basedir = os.path.abspath(os.path.dirname(__file__))

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('FLASK_SECRET_KEY', 'dev-secret-key')
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///' + os.path.join(basedir, 'accessibility.db'))
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

class AccessibilityPoint(db.Model):
    __tablename__ = 'accessibility_points'
    id = db.Column(db.Integer, primary_key=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    name = db.Column(db.String(128), nullable=False, default='Unnamed Point')
    category = db.Column(db.String(64), nullable=False, default='other')
    difficulty_rating = db.Column(db.Integer, nullable=True)
    description = db.Column(db.Text, nullable=True)
    photo_url = db.Column(db.String(256), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'latitude': self.latitude,
            'longitude': self.longitude,
            'name': self.name,
            'category': self.category,
            'difficulty_rating': self.difficulty_rating,
            'description': self.description,
            'photo_url': self.photo_url,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/points', methods=['GET', 'POST'])
def points():
    if request.method == 'GET':
        category = request.args.get('category')
        query = AccessibilityPoint.query
        if category and category != 'all':
            query = query.filter_by(category=category)
        points = query.order_by(AccessibilityPoint.created_at.desc()).all()
        return jsonify([p.to_dict() for p in points])
    elif request.method == 'POST':
        data = request.get_json()
        if not data:
            return jsonify({'error': 'Missing JSON'}), 400
        required = ['latitude', 'longitude', 'category']
        for field in required:
            if field not in data:
                return jsonify({'error': f'Missing field: {field}'}), 400
        point = AccessibilityPoint(
            latitude=data['latitude'],
            longitude=data['longitude'],
            name=data.get('name', 'Unnamed Point'),
            category=data['category'],
            difficulty_rating=data.get('difficulty_rating'),
            description=data.get('description'),
            photo_url=data.get('photo_url')
        )
        db.session.add(point)
        db.session.commit()
        return jsonify(point.to_dict()), 201

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        # Seed some initial points if empty
        if AccessibilityPoint.query.count() == 0:
            seed_points = [
                {'latitude': 40.7128, 'longitude': -74.0060, 'name': 'Student Center Ramp', 'category': 'ramp', 'difficulty_rating': 2, 'description': 'Main entrance ramp, slight slope.', 'photo_url': 'https://via.placeholder.com/150?text=Ramp'},
                {'latitude': 40.7135, 'longitude': -74.0055, 'name': 'Library Quiet Room', 'category': 'quiet_study', 'difficulty_rating': 1, 'description': 'Dedicated quiet study area on 2nd floor.', 'photo_url': 'https://via.placeholder.com/150?text=Quiet'},
                {'latitude': 40.7115, 'longitude': -74.0045, 'name': 'Accessible Parking Lot A', 'category': 'parking', 'difficulty_rating': 1, 'description': 'Reserved accessible spots near main entrance.', 'photo_url': 'https://via.placeholder.com/150?text=Parking'},
                {'latitude': 40.7120, 'longitude': -74.0070, 'name': 'Science Building Elevator', 'category': 'elevator', 'difficulty_rating': 2, 'description': 'Elevator to all floors, occasional breakdowns.', 'photo_url': 'https://via.placeholder.com/150?text=Elevator'},
                {'latitude': 40.7140, 'longitude': -74.0030, 'name': 'Dormitory Accessible Bathroom', 'category': 'bathroom', 'difficulty_rating': 3, 'description': 'Ground floor accessible restroom, tight turn radius.', 'photo_url': 'https://via.placeholder.com/150?text=Bathroom'},
            ]
            for sp in seed_points:
                point = AccessibilityPoint(**sp)
                db.session.add(point)
            db.session.commit()
    app.run(debug=True)
# adjust
# hmm
# good enough
# tweak
# recheck this
# recheck this
