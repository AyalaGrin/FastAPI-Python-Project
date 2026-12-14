import os
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.orm import Session
import security
import models
import schemas
from database import get_db

# מבנה הטבלאות מנוהל על ידי מיגרציות של alembic (לכן אין כאן create_all)
app = FastAPI(title="Tasks API")

# מאפשר לצד הלקוח (Angular, שרץ בכתובת אחרת) לפנות ל-API מהדפדפן
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:4200").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in CORS_ORIGINS if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# auto_error=False - אנחנו מחליטים בעצמנו מה להחזיר כשאין טוקן (401)
bearer_scheme = HTTPBearer(auto_error=False)

ALL_ROLES = ("admin", "secretary", "user")


# ============================================================
#                  AUTH HELPERS (מי פונה? האם מותר לו?)
# ============================================================

def get_current_user(
        credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
        db: Session = Depends(get_db),
) -> models.User:
    """אימות: האם יש טוקן תקין והמשתמש קיים? אחרת 401."""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = security.decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user = db.get(models.User, int(payload["sub"]))
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_role(*allowed_roles: str):
    """הרשאה: האם התפקיד של המשתמש הוא אחד מהתפקידים המורשים? אחרת 403."""

    def role_checker(current_user: models.User = Depends(get_current_user)) -> models.User:
        if current_user.role not in allowed_roles:
            raise HTTPException(status_code=403, detail="Not enough permissions")
        return current_user

    return role_checker


def check_user_access(user_id: int, current_user: models.User):
    """משתמש רגיל רשאי לגשת רק לנתוני המשתמש שלו."""
    if current_user.role == "user" and user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")


def check_task_access(task: models.Task, current_user: models.User):
    """משתמש רגיל רשאי לגשת רק למשימות שלו."""
    if current_user.role == "user" and task.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")


def issue_tokens(user: models.User) -> dict:
    """יוצר זוג טוקנים. צד הלקוח קורא מהטוקן את התפקיד והשם כדי להחליט מה להציג (כפתורי עריכה וכו')."""
    claims = {"sub": str(user.id), "role": user.role, "name": user.name}
    return {
        "access_token": security.create_access_token(claims),
        "refresh_token": security.create_refresh_token({"sub": str(user.id)}),
        "token_type": "bearer",
    }


# ============================================================
#                     REGISTER / LOGIN (ציבורי)
# ============================================================

@app.post("/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
def register(data: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(models.User).where(models.User.email == data.email))
    if existing:
        raise HTTPException(status_code=400, detail="Email already exists")

    user = models.User(
        name=data.name,
        email=data.email,
        password_hash=security.hash_password(data.password),
        role="user",  # הרשמה תמיד נותנת את התפקיד "user"
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/login", response_model=schemas.Token)
def login(data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.scalar(select(models.User).where(models.User.email == data.email))
    if not user or not user.password_hash or not security.verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return issue_tokens(user)


@app.post("/refresh", response_model=schemas.Token)
def refresh(data: schemas.RefreshRequest, db: Session = Depends(get_db)):
    """מחליף טוקן רענון תקין בזוג טוקנים חדש (rotation)."""
    payload = security.decode_token(data.refresh_token, "refresh")
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    # קוראים שוב את המשתמש מהמסד, כדי ששינוי תפקיד או מחיקת משתמש יבואו לידי ביטוי בטוקן החדש
    user = db.get(models.User, int(payload["sub"]))
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return issue_tokens(user)


@app.get("/me", response_model=schemas.UserResponse)
def me(current_user: models.User = Depends(get_current_user)):
    return current_user


# ============================================================
#                          USERS
# ============================================================

@app.get("/users", response_model=list[schemas.UserResponse])
def list_users(
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    if current_user.role == "user":
        return [current_user]  # משתמש רגיל רואה רק את עצמו
    return db.scalars(select(models.User)).all()


@app.get("/users/{user_id}", response_model=schemas.UserResponse)
def get_user(
        user_id: int,
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    check_user_access(user_id, current_user)
    user = db.get(models.User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.put("/users/{user_id}", response_model=schemas.UserResponse)
def update_user(
        user_id: int,
        data: schemas.UserUpdate,
        current_user: models.User = Depends(require_role("admin", "user")),
        db: Session = Depends(get_db)):
    check_user_access(user_id, current_user)
    user = db.get(models.User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    changes = data.model_dump(exclude_unset=True)

    # רק מנהל יכול לשנות תפקידים (אף אחד לא יכול לקדם את עצמו)
    if current_user.role != "admin":
        changes.pop("role", None)

    # אם משנים אימייל, מוודאים שאף משתמש אחר לא משתמש בו כבר
    if "email" in changes:
        taken = db.scalar(
            select(models.User).where(
                models.User.email == changes["email"],
                models.User.id != user_id,
            )
        )
        if taken:
            raise HTTPException(status_code=400, detail="Email already exists")

    for field, value in changes.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)
    return user


@app.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
        user_id: int,
        current_user: models.User = Depends(require_role("admin")),
        db: Session = Depends(get_db)):
    user = db.get(models.User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # PostgreSQL לא יאפשר למחוק משתמש שעדיין יש לו משימות
    has_tasks = db.scalar(select(models.Task.id).where(models.Task.user_id == user_id).limit(1))
    if has_tasks:
        raise HTTPException(status_code=409, detail="User still has tasks. Delete or reassign them first")

    db.delete(user)
    db.commit()


@app.get("/users/{user_id}/tasks", response_model=list[schemas.TaskResponse])
def get_user_tasks(
        user_id: int,
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    check_user_access(user_id, current_user)
    user = db.get(models.User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return db.scalars(select(models.Task).where(models.Task.user_id == user_id)).all()


# ============================================================
#                         PROJECTS
#  לפרויקטים אין בעלים, ולכן: כולם יכולים לקרוא, ורק מנהל יכול לשנות
# ============================================================

@app.post("/projects", response_model=schemas.ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
        data: schemas.ProjectCreate,
        current_user: models.User = Depends(require_role("admin")),
        db: Session = Depends(get_db)):
    project = models.Project(**data.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@app.get("/projects", response_model=list[schemas.ProjectResponse])
def list_projects(
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    return db.scalars(select(models.Project)).all()


@app.get("/projects/{project_id}", response_model=schemas.ProjectResponse)
def get_project(
        project_id: int,
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    project = db.get(models.Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@app.put("/projects/{project_id}", response_model=schemas.ProjectResponse)
def update_project(
        project_id: int,
        data: schemas.ProjectUpdate,
        current_user: models.User = Depends(require_role("admin")),
        db: Session = Depends(get_db)):
    project = db.get(models.Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(project, field, value)

    db.commit()
    db.refresh(project)
    return project


@app.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
        project_id: int,
        current_user: models.User = Depends(require_role("admin")),
        db: Session = Depends(get_db)):
    project = db.get(models.Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    has_tasks = db.scalar(select(models.Task.id).where(models.Task.project_id == project_id).limit(1))
    if has_tasks:
        raise HTTPException(status_code=409, detail="Project still has tasks. Delete them first")

    db.delete(project)
    db.commit()


@app.get("/projects/{project_id}/tasks", response_model=list[schemas.TaskResponse])
def get_project_tasks(
        project_id: int,
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    project = db.get(models.Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    query = select(models.Task).where(models.Task.project_id == project_id)
    if current_user.role == "user":
        query = query.where(models.Task.user_id == current_user.id)
    return db.scalars(query).all()


# ============================================================
#                           TASKS
# ============================================================

@app.post("/tasks", response_model=schemas.TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
        data: schemas.TaskCreate,
        current_user: models.User = Depends(require_role("admin", "user")),
        db: Session = Depends(get_db)):
    # משתמש רגיל תמיד יוצר משימות לעצמו (מחליטים על כך לפני הבדיקות)
    if current_user.role == "user":
        data.user_id = current_user.id

    # המשימה חייבת להיות שייכת למשתמש קיים ולפרויקט קיים
    if not db.get(models.User, data.user_id):
        raise HTTPException(status_code=404, detail="User not found")
    if not db.get(models.Project, data.project_id):
        raise HTTPException(status_code=404, detail="Project not found")

    task = models.Task(**data.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@app.get("/tasks", response_model=list[schemas.TaskResponse])
def list_tasks(
        task_status: str | None = None,
        priority: int | None = None,
        user_id: int | None = None,
        project_id: int | None = None,
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    query = select(models.Task)

    if task_status is not None:
        query = query.where(models.Task.status == task_status)
    if priority is not None:
        query = query.where(models.Task.priority == priority)
    if user_id is not None:
        query = query.where(models.Task.user_id == user_id)
    if project_id is not None:
        query = query.where(models.Task.project_id == project_id)

    # משתמש רגיל רואה רק את המשימות שלו
    if current_user.role == "user":
        query = query.where(models.Task.user_id == current_user.id)

    return db.scalars(query).all()


@app.get("/tasks/{task_id}", response_model=schemas.TaskResponse)
def get_task(
        task_id: int,
        current_user: models.User = Depends(require_role(*ALL_ROLES)),
        db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    check_task_access(task, current_user)
    return task


@app.put("/tasks/{task_id}", response_model=schemas.TaskResponse)
def update_task(
        task_id: int,
        data: schemas.TaskUpdate,
        current_user: models.User = Depends(require_role("admin", "user")),
        db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    check_task_access(task, current_user)

    changes = data.model_dump(exclude_unset=True)
    # משתמש רגיל לא יכול להעביר את המשימה שלו למשתמש אחר
    if current_user.role == "user":
        changes.pop("user_id", None)

    for field, value in changes.items():
        setattr(task, field, value)

    db.commit()
    db.refresh(task)
    return task


@app.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
        task_id: int,
        current_user: models.User = Depends(require_role("admin", "user")),
        db: Session = Depends(get_db)):
    task = db.get(models.Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    check_task_access(task, current_user)

    db.delete(task)
    db.commit()