from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import db, MutualFund

mutual_funds_bp = Blueprint('mutual_funds', __name__)

@mutual_funds_bp.route('/', methods=['GET'])
@jwt_required()
def get_mutual_funds():
    # Get only active mutual funds for regular users
    funds = MutualFund.query.filter_by(is_active=True).all()
    return jsonify({'mutual_funds': [fund.to_dict() for fund in funds]}), 200

@mutual_funds_bp.route('/<int:fund_id>', methods=['GET'])
@jwt_required()
def get_mutual_fund(fund_id):
    fund = MutualFund.query.get(fund_id)
    
    if not fund:
        return jsonify({'error': 'Mutual fund not found'}), 404
    
    return jsonify({'mutual_fund': fund.to_dict()}), 200
