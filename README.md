# Tasks API

API לניהול משתמשים, פרויקטים ומשימות, שנבנה ב-**FastAPI** מעל מסד נתונים **PostgreSQL**.

מה יש בפרויקט:

- פעולות CRUD על משתמשים, פרויקטים ומשימות
- הרשמה והתחברות, עם סיסמאות מוצפנות (גיבוב **bcrypt**)
- אימות באמצעות **JWT**: כל הקריאות, חוץ מהרשמה והתחברות, דורשות טוקן
- הרשאות לפי תפקיד: מנהל (admin), מזכיר (secretary) ומשתמש (user)
- מיגרציות למסד הנתונים עם **Alembic** (תיקיית `alembic`)

---

## דרישות מקדימות

- Python 3.10 ומעלה
- PostgreSQL (מומלץ להתקין יחד עם pgAdmin)
- Git

---

## התקנה והרצה (על מחשב חדש)

### 1. הורדת הפרויקט

```bash
git clone https://github.com/AyalaGrin/FastAPI-Python-Project.git
cd FastAPI-Python-Project
```

### 2. סביבה וירטואלית והתקנת ספריות

Windows (PowerShell):

```bash
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. יצירת מסד נתונים ריק

ב-pgAdmin: קליק ימני על Databases, ואז Create, ואז Database, ולקרוא לו `tasks_db`.
או ב-Query Tool / SQL Shell:

```sql
CREATE DATABASE tasks_db;
```

### 4. קובץ ההגדרות `.env`

להעתיק את `.env.example` לקובץ בשם `.env` ולמלא:

```
DATABASE_URL=postgresql+psycopg2://postgres:<הסיסמה שלכם>@localhost:5432/tasks_db
SECRET_KEY=<מחרוזת אקראית ארוכה>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

יצירת `SECRET_KEY` אקראי:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### 5. הרצת המיגרציות (יצירת הטבלאות)

```bash
alembic upgrade head
```

הפקודה מריצה את כל המיגרציות לפי הסדר: יצירת הטבלאות (users, projects, tasks), הוספת העמודה `password_hash`, והוספת העמודה `role`.

### 6. הרצת השרת

```bash
uvicorn main:app --reload
```

ממשק הבדיקות (Swagger) זמין בכתובת: <http://127.0.0.1:8000/docs>

---

## יצירת המנהל הראשון

ההרשמה (`POST /register`) נותנת **תמיד** תפקיד `user`, מטעמי אבטחה, כדי שאף אחד לא יוכל להכריז על עצמו כמנהל.
לכן את המנהל הראשון יוצרים פעם אחת, ישירות במסד הנתונים:

1. להירשם דרך `POST /register` עם האימייל הרצוי (למשל `admin@example.com`).
2. ב-pgAdmin: קליק ימני על `tasks_db`, ואז Query Tool, ולהריץ:

   ```sql
   UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';
   ```

   (להחליף לאימייל שנרשמתם איתו. חשוב להריץ על המסד `tasks_db`.)
3. לבדיקה: `SELECT id, email, role FROM users;` העמודה `role` אמורה להראות `admin`.
4. להתחבר דרך `POST /login` (ראו בהמשך).

מכאן והלאה המנהל מקדם משתמשים אחרים דרך ה-API, ללא גישה למסד:
`PUT /users/{id}` עם הגוף `{"role": "secretary"}` (או `"admin"`, או `"user"`).

---

## איך משתמשים ב-API (Swagger)

1. פותחים את `/docs`. בהתחלה רק `POST /register` ו-`POST /login` פתוחות. כל השאר נעולות.
2. **הרשמה**: `POST /register` עם
   ```json
   {"name": "Dana", "email": "dana@example.com", "password": "12345678"}
   ```
   (הסיסמה באורך 8 עד 72 תווים). מתקבל 201 עם פרטי המשתמש, בלי סיסמה.
3. **התחברות**: `POST /login` עם אימייל וסיסמה. מתקבל `access_token`.
4. **העתקת הטוקן**: לוחצים על הכפתור **Authorize** (למעלה בצד ימין), מדביקים את הטוקן (בלי המילה Bearer), ולוחצים Authorize ואז Close.
5. עכשיו אפשר להפעיל קריאות לפי התפקיד.
6. כדי לעבור למשתמש אחר: Authorize, אז Logout, ולהדביק טוקן חדש.

הטוקן תקף ל-30 דקות (אפשר לשנות ב-`.env`). אחרי שהוא פג מקבלים 401 ויש להתחבר מחדש.

בקריאה ישירה (ללא Swagger) הטוקן נשלח בכותרת:
`Authorization: Bearer <token>`

---

## הרשאות לפי תפקיד

| תפקיד | מה מותר |
|---|---|
| **admin (מנהל)** | הכל: קריאה, יצירה, עדכון ומחיקה של כל הנתונים, וגם שינוי תפקידים |
| **secretary (מזכיר)** | גישה לכל הנתונים, **לקריאה בלבד**. כל ניסיון לכתוב מחזיר 403 |
| **user (משתמש)** | רק הנתונים שלו: המשתמש שלו והמשימות שלו. פרויקטים פתוחים לקריאה |

כללים נוספים:

- משתמש רגיל שיוצר משימה, היא תמיד נרשמת על שמו.
- משתמש רגיל לא יכול לשנות תפקיד (גם לא לעצמו). השדה פשוט מתעלמים ממנו.
- לפרויקטים אין בעלים, ולכן כולם יכולים לקרוא אותם, ורק מנהל יכול ליצור, לעדכן ולמחוק.

---

## רשימת הקריאות

| קריאה | מי מורשה | הערות |
|---|---|---|
| `POST /register` | כולם | יוצר משתמש בתפקיד `user` |
| `POST /login` | כולם | מחזיר טוקן JWT |
| `GET /users` | כל המחוברים | משתמש רגיל רואה רק את עצמו |
| `GET /users/{id}` | כל המחוברים | משתמש רגיל, רק את עצמו |
| `PUT /users/{id}` | admin, user | משתמש רגיל, רק את עצמו. רק מנהל משנה תפקיד |
| `DELETE /users/{id}` | admin | 409 אם עדיין יש למשתמש משימות |
| `GET /users/{id}/tasks` | כל המחוברים | משתמש רגיל, רק את שלו |
| `GET /projects` | כל המחוברים | |
| `GET /projects/{id}` | כל המחוברים | |
| `POST /projects` | admin | |
| `PUT /projects/{id}` | admin | |
| `DELETE /projects/{id}` | admin | 409 אם יש בו משימות |
| `GET /projects/{id}/tasks` | כל המחוברים | משתמש רגיל רואה רק את משימותיו |
| `GET /tasks` | כל המחוברים | פילטרים: `task_status`, `priority`, `user_id`, `project_id`. משתמש רגיל רואה רק את שלו |
| `GET /tasks/{id}` | כל המחוברים | משתמש רגיל, רק משימה שלו |
| `POST /tasks` | admin, user | חובה `user_id` ו-`project_id` קיימים |
| `PUT /tasks/{id}` | admin, user | משתמש רגיל, רק משימה שלו |
| `DELETE /tasks/{id}` | admin, user | משתמש רגיל, רק משימה שלו |

### קודי תשובה

| קוד | משמעות |
|---|---|
| 200 / 201 / 204 | הצלחה / נוצר / בוצע ללא תוכן |
| 400 | בקשה לא תקינה (למשל אימייל שכבר קיים) |
| **401** | אין טוקן, או שהטוקן לא תקין או פג תוקף, או התחברות שגויה |
| **403** | המשתמש מחובר, אבל התפקיד שלו לא מורשה לפעולה |
| 404 | המשאב לא נמצא |
| 409 | התנגשות (מחיקה של משתמש או פרויקט שיש להם משימות) |
| 422 | הנתונים שנשלחו לא עברו בדיקת תקינות (למשל סיסמה קצרה מ-8 תווים) |

---

## מבנה הפרויקט

| קובץ / תיקייה | תפקיד |
|---|---|
| `main.py` | הנתיבים (endpoints) ובדיקות האימות וההרשאות |
| `models.py` | מבנה הטבלאות (SQLAlchemy) |
| `schemas.py` | מבנה הנתונים שנכנסים ל-API ויוצאים ממנו (Pydantic) |
| `security.py` | גיבוב סיסמאות (bcrypt), יצירה ופענוח של טוקני JWT |
| `database.py` | החיבור למסד הנתונים |
| `alembic/`, `alembic.ini` | המיגרציות והגדרותיהן |
| `.env.example` | תבנית להגדרות הסביבה (`.env` האמיתי לא בגיט) |
| `requirements.txt` | רשימת הספריות |

---

## מיגרציות (Alembic)

מבנה הטבלאות מנוהל **רק** על ידי מיגרציות (אין `create_all`).

```bash
alembic upgrade head                                   # הרצת כל המיגרציות
alembic downgrade -1                                   # ביטול המיגרציה האחרונה
alembic history                                        # היסטוריית המיגרציות
alembic revision --autogenerate -m "תיאור השינוי"      # יצירת מיגרציה חדשה אחרי שינוי ב-models.py
```

אחרי `revision --autogenerate` כדאי לפתוח את הקובץ שנוצר ב-`alembic/versions/` ולבדוק אותו לפני הרצת `upgrade`.

---

## אבטחה

- סיסמאות לא נשמרות כמו שהן: נשמר רק גיבוב bcrypt (עם salt אוטומטי). אין שום קריאה שמחזירה סיסמה או גיבוב.
- הטוקן נחתם עם `SECRET_KEY` ופג אחרי 30 דקות.
- התפקיד נבדק מול המסד בכל בקשה, ולכן שינוי תפקיד משפיע מיד.
- הגדרות סודיות נמצאות ב-`.env` שלא עולה לגיט.

---

## פתרון בעיות נפוצות

| בעיה | פתרון |
|---|---|
| `SECRET_KEY is missing` | ליצור קובץ `.env` מתוך `.env.example` ולמלא `SECRET_KEY` |
| שגיאת התחברות למסד (`password authentication failed` או `connection refused`) | לבדוק את `DATABASE_URL` ב-`.env` (משתמש, סיסמה, פורט, שם מסד), ולוודא ש-PostgreSQL רץ |
| `relation "users" does not exist` | לא הורצו מיגרציות: `alembic upgrade head` |
| `database "tasks_db" does not exist` | ליצור את המסד (שלב 3) |
| 401 בכל קריאה | לא בוצע Authorize, או שהטוקן פג: להתחבר שוב ולהדביק טוקן חדש |
| 403 | התפקיד של המשתמש המחובר לא מורשה לפעולה הזו (ראו טבלת ההרשאות) |