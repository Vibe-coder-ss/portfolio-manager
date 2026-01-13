import os
from config import Config
from flask import Flask, send_from_directory
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from models import MutualFund, User, db


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Initialize extensions with proper CORS configuration
    CORS(
        app,
        resources={
            r"/api/*": {"origins": ["http://localhost:3000", "http://127.0.0.1:3000"]}
        },
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    )
    db.init_app(app)
    JWTManager(app)
    Bcrypt(app)

    # Register blueprints
    from routes.auth import auth_bp
    from routes.mutual_funds import mutual_funds_bp
    from routes.investments import investments_bp
    from routes.admin import admin_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(mutual_funds_bp, url_prefix="/api/mutual-funds")
    app.register_blueprint(investments_bp, url_prefix="/api/investments")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")

    # Create database tables and seed data
    with app.app_context():
        db.create_all()
        seed_data()

    # Serve static files in production
    if os.environ.get("SERVE_STATIC"):
        @app.route("/", defaults={"path": ""})
        @app.route("/<path:path>")
        def serve(path):
            if path != "" and os.path.exists(os.path.join(app.static_folder, path)):
                return send_from_directory(app.static_folder, path)
            else:
                return send_from_directory(app.static_folder, "index.html")

    return app


def seed_data():
    """Seed initial data if database is empty"""
    from flask_bcrypt import Bcrypt

    bcrypt = Bcrypt()

    # Create admin user if not exists
    if not User.query.filter_by(email="admin@finmanager.com").first():
        admin_password = bcrypt.generate_password_hash("admin123").decode("utf-8")
        admin = User(
            email="admin@finmanager.com",
            password=admin_password,
            name="Admin User",
            is_admin=True,
        )
        db.session.add(admin)

    # Create sample mutual funds if none exist
    if MutualFund.query.count() == 0:
        sample_funds = [
            {
                "name": "HDFC Top 100 Fund",
                "category": "Large Cap",
                "description": "Invests in top 100 companies by market capitalization",
                "current_nav": 856.45,
            },
            {
                "name": "SBI Blue Chip Fund",
                "category": "Large Cap",
                "description": "Focuses on large cap stocks with stable returns",
                "current_nav": 72.34,
            },
            {
                "name": "Axis Midcap Fund",
                "category": "Mid Cap",
                "description": "Invests primarily in mid-sized companies",
                "current_nav": 98.67,
            },
            {
                "name": "ICICI Prudential Small Cap Fund",
                "category": "Small Cap",
                "description": "High growth potential small cap investments",
                "current_nav": 65.23,
            },
            {
                "name": "Mirae Asset Emerging Bluechip",
                "category": "Large & Mid Cap",
                "description": "Blend of large and mid cap stocks",
                "current_nav": 112.89,
            },
            {
                "name": "Parag Parikh Flexi Cap Fund",
                "category": "Flexi Cap",
                "description": "Flexible allocation across market caps",
                "current_nav": 58.45,
            },
            {
                "name": "HDFC Index Fund Nifty 50",
                "category": "Index Fund",
                "description": "Tracks Nifty 50 index passively",
                "current_nav": 178.90,
            },
            {
                "name": "Kotak Equity Opportunities Fund",
                "category": "Large & Mid Cap",
                "description": "Opportunities fund with mixed allocation",
                "current_nav": 245.67,
            },
            {
                "name": "DSP Tax Saver Fund",
                "category": "ELSS",
                "description": "Tax saving equity linked savings scheme",
                "current_nav": 89.34,
            },
            {
                "name": "Nippon India Balanced Advantage Fund",
                "category": "Hybrid",
                "description": "Dynamic asset allocation between equity and debt",
                "current_nav": 145.78,
            },
        ]

        for fund_data in sample_funds:
            fund = MutualFund(**fund_data)
            db.session.add(fund)

    db.session.commit()


if __name__ == "__main__":
    import logging

    # Enable request/response logging
    logging.basicConfig(level=logging.DEBUG)
    logger = logging.getLogger("werkzeug")
    logger.setLevel(logging.DEBUG)

    app = create_app()
    app.run(debug=True, port=8000, host="0.0.0.0", use_reloader=False)
    app.run(debug=True, port=8000, host='0.0.0.0', use_reloader=False)
