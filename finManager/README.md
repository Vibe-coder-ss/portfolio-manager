# FinManager - Mutual Fund Investment Tracker

A full-stack web application for tracking mutual fund investments with user authentication and admin management capabilities.

## Features

### User Features
- **User Registration & Login**: Secure authentication system
- **Dashboard**: View all investments with summary statistics
- **Add Investments**: Select mutual funds from a predefined list and add investment details
- **Investment Tracking**: Track NAV, units, purchase date, and calculate gains/losses
- **Portfolio Summary**: View total invested amount, current value, and overall returns

### Admin Features
- **Manage Mutual Funds**: Add, edit, update, and remove mutual funds
- **Fund Categories**: Organize funds by categories (Large Cap, Mid Cap, etc.)
- **Activate/Deactivate Funds**: Soft delete functionality
- **User Management**: View all registered users

## Tech Stack

### Backend
- **Python 3.8+**
- **Flask**: Web framework
- **Flask-SQLAlchemy**: ORM for database operations
- **Flask-JWT-Extended**: JWT authentication
- **Flask-CORS**: Cross-origin resource sharing
- **Flask-Bcrypt**: Password hashing
- **SQLite**: Database (easily switchable to PostgreSQL)

### Frontend
- **React 18**
- **React Router v6**: Client-side routing
- **Axios**: HTTP client
- **Context API**: State management
- **CSS3**: Custom styling

## Project Structure

```
finManager/
├── backend/
│   ├── app.py              # Main application entry point
│   ├── config.py           # Configuration settings
│   ├── models.py           # Database models
│   ├── requirements.txt    # Python dependencies
│   └── routes/
│       ├── auth.py         # Authentication endpoints
│       ├── mutual_funds.py # Mutual funds endpoints
│       ├── investments.py  # Investment endpoints
│       └── admin.py        # Admin endpoints
│
├── frontend/
│   ├── package.json
│   ├── public/
│   │   └── index.html
│   └── src/
│       ├── index.js
│       ├── App.js
│       ├── App.css
│       ├── components/
│       │   ├── Navbar.js
│       │   ├── PrivateRoute.js
│       │   └── AdminRoute.js
│       ├── pages/
│       │   ├── Login.js
│       │   ├── Signup.js
│       │   ├── Dashboard.js
│       │   ├── AddInvestment.js
│       │   └── AdminPanel.js
│       ├── context/
│       │   └── AuthContext.js
│       └── services/
│           └── api.js
│
└── README.md
```

## Installation & Setup

### Prerequisites
- Python 3.8 or higher
- Node.js 16 or higher
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd finManager/backend
   ```

2. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Run the backend server:
   ```bash
   python app.py
   ```
   
   The backend will start at `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd finManager/frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```
   
   The frontend will start at `http://localhost:3000`

## Default Credentials

### Admin Account
- **Email**: admin@finmanager.com
- **Password**: admin123

The application comes pre-seeded with:
- 1 Admin user
- 10 Sample mutual funds across different categories

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |

### Mutual Funds (Protected)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/mutual-funds/` | Get all active funds |
| GET | `/api/mutual-funds/:id` | Get fund by ID |

### Investments (Protected)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/investments/` | Get user's investments |
| POST | `/api/investments/` | Add new investment |
| PUT | `/api/investments/:id` | Update investment |
| DELETE | `/api/investments/:id` | Delete investment |

### Admin (Admin Only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/mutual-funds` | Get all funds (including inactive) |
| POST | `/api/admin/mutual-funds` | Create new fund |
| PUT | `/api/admin/mutual-funds/:id` | Update fund |
| DELETE | `/api/admin/mutual-funds/:id` | Deactivate fund |
| DELETE | `/api/admin/mutual-funds/:id/permanent` | Permanently delete fund |
| GET | `/api/admin/users` | Get all users |

## Database Schema

### Users Table
| Column | Type | Description |
|--------|------|-------------|
| id | Integer | Primary key |
| email | String | Unique email |
| password | String | Hashed password |
| name | String | User's name |
| is_admin | Boolean | Admin flag |
| created_at | DateTime | Creation timestamp |

### Mutual Funds Table
| Column | Type | Description |
|--------|------|-------------|
| id | Integer | Primary key |
| name | String | Fund name |
| category | String | Fund category |
| description | Text | Fund description |
| current_nav | Float | Current NAV |
| is_active | Boolean | Active status |
| created_at | DateTime | Creation timestamp |
| updated_at | DateTime | Last update timestamp |

### Investments Table
| Column | Type | Description |
|--------|------|-------------|
| id | Integer | Primary key |
| user_id | Integer | Foreign key to users |
| mutual_fund_id | Integer | Foreign key to mutual_funds |
| purchase_date | Date | Date of purchase |
| nav | Float | NAV at purchase |
| units | Float | Units allocated |
| created_at | DateTime | Creation timestamp |

## Environment Variables

### Backend (.env)
```env
SECRET_KEY=your-secret-key
JWT_SECRET_KEY=your-jwt-secret
DATABASE_URL=sqlite:///finmanager.db  # or PostgreSQL URL
```

### Frontend (.env)
```env
REACT_APP_API_URL=http://localhost:5000/api
```

## Screenshots

1. **Login Page**: Clean authentication interface
2. **Dashboard**: Overview of all investments with summary cards
3. **Add Investment**: Form to add new mutual fund investments
4. **Admin Panel**: Manage mutual funds and view statistics

## License

MIT License - Feel free to use this project for learning or personal use.
