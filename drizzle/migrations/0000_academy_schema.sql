
create type public.app_role as enum ('admin','trainer','student');
create type public.attendance_status as enum ('present','absent','leave');
create type public.session_status as enum ('planned','completed');
create type public.leave_status as enum ('pending','approved','rejected');
create type public.stock_txn_type as enum ('received','issued');
create type public.feedback_kind as enum ('trainer','session','student');
create type public.submission_status as enum ('submitted','reviewed');

-- ============ tables ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  email text not null default '' check (char_length(email) <= 255),
  phone text check (phone is null or char_length(phone) <= 30),
  created_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.app_role not null
);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text check (description is null or char_length(description) <= 1000),
  trainer_id uuid references public.profiles(id) on delete set null,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index batches_trainer_id_idx on public.batches (trainer_id);

create table public.batch_students (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index batch_students_batch_id_idx on public.batch_students (batch_id);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  status public.attendance_status not null,
  marked_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, date)
);
create index attendance_batch_date_idx on public.attendance (batch_id, date);

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 200),
  description text check (description is null or char_length(description) <= 2000),
  session_date date not null,
  start_time time,
  status public.session_status not null default 'planned',
  completed_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index training_sessions_batch_date_idx on public.training_sessions (batch_id, session_date);

create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 100),
  category text check (category is null or char_length(category) <= 60),
  quantity integer not null default 0 check (quantity >= 0),
  low_stock_threshold integer not null default 2 check (low_stock_threshold >= 0),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create table public.stock_transactions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.stock_items(id) on delete cascade,
  txn_type public.stock_txn_type not null,
  quantity integer not null check (quantity > 0 and quantity <= 100000),
  party text check (party is null or char_length(party) <= 120),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index stock_transactions_item_idx on public.stock_transactions (item_id, created_at desc);

create table public.coding_problems (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null check (char_length(description) between 1 and 5000),
  due_date date,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index coding_problems_batch_idx on public.coding_problems (batch_id);

create table public.code_submissions (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid references public.coding_problems(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  language text not null check (language in ('python','javascript','java','c','cpp')),
  code text not null check (char_length(code) between 1 and 20000),
  stdin text check (stdin is null or char_length(stdin) <= 5000),
  output text check (output is null or char_length(output) <= 20000),
  has_error boolean not null default false,
  status public.submission_status not null default 'submitted',
  review_comment text check (review_comment is null or char_length(review_comment) <= 2000),
  score integer check (score is null or (score between 0 and 100)),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index code_submissions_student_idx on public.code_submissions (student_id, created_at desc);
create index code_submissions_problem_idx on public.code_submissions (problem_id);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind public.feedback_kind not null,
  target_user_id uuid references public.profiles(id) on delete cascade,
  session_id uuid references public.training_sessions(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index feedback_author_idx on public.feedback (author_id, created_at desc);
create index feedback_target_idx on public.feedback (target_user_id);
create index feedback_session_idx on public.feedback (session_id);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_date date not null,
  to_date date not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  status public.leave_status not null default 'pending',
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (to_date >= from_date)
);
create index leave_requests_user_idx on public.leave_requests (user_id, created_at desc);
create index leave_requests_status_idx on public.leave_requests (status);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 1 and 3000),
  created_by uuid,
  created_at timestamptz not null default now()
);

-- ============ grants ============
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert, update, delete on public.batches, public.batch_students, public.attendance,
  public.training_sessions, public.stock_items, public.coding_problems, public.announcements,
  public.leave_requests to authenticated;
grant select, insert on public.stock_transactions to authenticated;
grant select, insert, update on public.code_submissions to authenticated;
grant select, insert, delete on public.feedback to authenticated;
grant all on public.profiles, public.user_roles, public.batches, public.batch_students, public.attendance,
  public.training_sessions, public.stock_items, public.stock_transactions, public.coding_problems,
  public.code_submissions, public.feedback, public.leave_requests, public.announcements to service_role;

-- ============ helper functions ============
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'admin')
$$;

create or replace function public.trainer_batch_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.batches where trainer_id = auth.uid()
$$;

create or replace function public.student_batch_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select batch_id from public.batch_students where student_id = auth.uid()
$$;

create or replace function public.trainer_student_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select bs.student_id from public.batch_students bs
  join public.batches b on b.id = bs.batch_id
  where b.trainer_id = auth.uid()
$$;

create or replace function public.visible_profile_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select auth.uid()
  union
  select p.id from public.profiles p where public.has_role(auth.uid(), 'admin')
  union
  select bs.student_id from public.batch_students bs
    join public.batches b on b.id = bs.batch_id where b.trainer_id = auth.uid()
  union
  select b.trainer_id from public.batches b
    join public.batch_students bs on bs.batch_id = b.id
    where bs.student_id = auth.uid() and b.trainer_id is not null
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.trainer_batch_ids() from public, anon;
grant execute on function public.trainer_batch_ids() to authenticated, service_role;
revoke execute on function public.student_batch_ids() from public, anon;
grant execute on function public.student_batch_ids() to authenticated, service_role;
revoke execute on function public.trainer_student_ids() from public, anon;
grant execute on function public.trainer_student_ids() to authenticated, service_role;
revoke execute on function public.visible_profile_ids() from public, anon;
grant execute on function public.visible_profile_ids() to authenticated, service_role;
grant execute on function public.admin_exists() to anon, authenticated, service_role;

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.batches enable row level security;
alter table public.batch_students enable row level security;
alter table public.attendance enable row level security;
alter table public.training_sessions enable row level security;
alter table public.stock_items enable row level security;
alter table public.stock_transactions enable row level security;
alter table public.coding_problems enable row level security;
alter table public.code_submissions enable row level security;
alter table public.feedback enable row level security;
alter table public.leave_requests enable row level security;
alter table public.announcements enable row level security;

-- profiles
create policy "profiles_select" on public.profiles for select to authenticated
  using (id in (select public.visible_profile_ids()));
create policy "profiles_update_admin" on public.profiles for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- user_roles
create policy "user_roles_select" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- batches
create policy "batches_select" on public.batches for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or trainer_id = (select auth.uid())
    or id in (select public.student_batch_ids()));
create policy "batches_insert" on public.batches for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "batches_update" on public.batches for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "batches_delete" on public.batches for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- batch_students
create policy "batch_students_select" on public.batch_students for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or student_id = (select auth.uid())
    or batch_id in (select public.trainer_batch_ids()));
create policy "batch_students_insert" on public.batch_students for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "batch_students_update" on public.batch_students for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "batch_students_delete" on public.batch_students for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- attendance: students can only read their own; only the batch trainer or an admin can write
create policy "attendance_select" on public.attendance for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or student_id = (select auth.uid())
    or batch_id in (select public.trainer_batch_ids()));
create policy "attendance_insert" on public.attendance for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));
create policy "attendance_update" on public.attendance for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));
create policy "attendance_delete" on public.attendance for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));

-- training_sessions
create policy "sessions_select" on public.training_sessions for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids())
    or batch_id in (select public.student_batch_ids()));
create policy "sessions_insert" on public.training_sessions for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));
create policy "sessions_update" on public.training_sessions for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));
create policy "sessions_delete" on public.training_sessions for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));

-- stock (admin only)
create policy "stock_items_select" on public.stock_items for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "stock_items_insert" on public.stock_items for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "stock_items_update" on public.stock_items for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "stock_items_delete" on public.stock_items for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "stock_txn_select" on public.stock_transactions for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "stock_txn_insert" on public.stock_transactions for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- coding_problems
create policy "problems_select" on public.coding_problems for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids())
    or batch_id in (select public.student_batch_ids()));
create policy "problems_insert" on public.coding_problems for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));
create policy "problems_update" on public.coding_problems for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));
create policy "problems_delete" on public.coding_problems for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or batch_id in (select public.trainer_batch_ids()));

-- code_submissions
create policy "submissions_select" on public.code_submissions for select to authenticated
  using (student_id = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
    or student_id in (select public.trainer_student_ids()));
create policy "submissions_insert" on public.code_submissions for insert to authenticated
  with check (student_id = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'student')));
create policy "submissions_update" on public.code_submissions for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or student_id in (select public.trainer_student_ids()))
  with check ((select public.has_role((select auth.uid()), 'admin'))
    or student_id in (select public.trainer_student_ids()));

-- feedback
create policy "feedback_select" on public.feedback for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))
    or author_id = (select auth.uid())
    or target_user_id = (select auth.uid())
    or (kind = 'session' and session_id in (
      select s.id from public.training_sessions s where s.batch_id in (select public.trainer_batch_ids()))));
create policy "feedback_insert" on public.feedback for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "feedback_delete" on public.feedback for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')) or author_id = (select auth.uid()));

-- leave_requests
create policy "leave_select" on public.leave_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "leave_insert" on public.leave_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and decided_by is null
    and ((select public.has_role((select auth.uid()), 'student')) or (select public.has_role((select auth.uid()), 'trainer'))));
create policy "leave_update" on public.leave_requests for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "leave_delete" on public.leave_requests for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'pending');

-- announcements
create policy "announcements_select" on public.announcements for select to authenticated using (true);
create policy "announcements_insert" on public.announcements for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "announcements_update" on public.announcements for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "announcements_delete" on public.announcements for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- ============ triggers ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (new.id,
          left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100),
          left(coalesce(new.email, ''), 255),
          nullif(left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30), ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.check_batch_trainer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.trainer_id is not null and not public.has_role(new.trainer_id, 'trainer') then
    raise exception 'The selected person is not a trainer';
  end if;
  return new;
end $$;
create trigger batches_check_trainer before insert or update on public.batches
  for each row execute function public.check_batch_trainer();

create or replace function public.check_batch_student()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(new.student_id, 'student') then
    raise exception 'Only students can be added to a batch';
  end if;
  return new;
end $$;
create trigger batch_students_check before insert or update on public.batch_students
  for each row execute function public.check_batch_student();

create or replace function public.check_attendance()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.batch_students
                 where student_id = new.student_id and batch_id = new.batch_id) then
    raise exception 'This student is not in the selected batch';
  end if;
  if new.date > current_date + 1 then
    raise exception 'Attendance cannot be marked for a future date';
  end if;
  new.marked_by := coalesce(auth.uid(), new.marked_by);
  new.updated_at := now();
  return new;
end $$;
create trigger attendance_check before insert or update on public.attendance
  for each row execute function public.check_attendance();

create or replace function public.session_status_stamp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  end if;
  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status is distinct from 'completed' then
      new.completed_at := now();
    end if;
  else
    new.completed_at := null;
  end if;
  return new;
end $$;
create trigger sessions_stamp before insert or update on public.training_sessions
  for each row execute function public.session_status_stamp();

create or replace function public.apply_stock_transaction()
returns trigger language plpgsql security definer set search_path = public as $$
declare cur integer;
begin
  select quantity into cur from public.stock_items where id = new.item_id for update;
  if cur is null then
    raise exception 'Stock item not found';
  end if;
  if new.txn_type = 'issued' then
    if cur < new.quantity then
      raise exception 'Only % in stock, cannot issue %', cur, new.quantity;
    end if;
    update public.stock_items set quantity = cur - new.quantity where id = new.item_id;
  else
    update public.stock_items set quantity = cur + new.quantity where id = new.item_id;
  end if;
  new.created_by := coalesce(auth.uid(), new.created_by);
  return new;
end $$;
create trigger stock_txn_apply before insert on public.stock_transactions
  for each row execute function public.apply_stock_transaction();

create or replace function public.check_submission()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'submitted';
    new.review_comment := null;
    new.score := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    if new.problem_id is not null and not exists (
      select 1 from public.coding_problems p
      join public.batch_students bs on bs.batch_id = p.batch_id
      where p.id = new.problem_id and bs.student_id = new.student_id) then
      raise exception 'This problem is not assigned to your batch';
    end if;
  else
    if new.student_id is distinct from old.student_id
       or new.problem_id is distinct from old.problem_id
       or new.code is distinct from old.code
       or new.language is distinct from old.language
       or new.stdin is distinct from old.stdin
       or new.output is distinct from old.output
       or new.has_error is distinct from old.has_error
       or new.created_at is distinct from old.created_at then
      raise exception 'A saved submission cannot be changed, only reviewed';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end $$;
create trigger submissions_check before insert or update on public.code_submissions
  for each row execute function public.check_submission();

create or replace function public.check_feedback()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.has_role(new.author_id, 'student') then
    if new.kind = 'trainer' then
      new.session_id := null;
      if new.target_user_id is null or not exists (
        select 1 from public.batches b join public.batch_students bs on bs.batch_id = b.id
        where bs.student_id = new.author_id and b.trainer_id = new.target_user_id) then
        raise exception 'You can only give feedback about your own trainer';
      end if;
    elsif new.kind = 'session' then
      new.target_user_id := null;
      if new.session_id is null or not exists (
        select 1 from public.training_sessions s join public.batch_students bs on bs.batch_id = s.batch_id
        where s.id = new.session_id and bs.student_id = new.author_id) then
        raise exception 'You can only give feedback about sessions of your own batch';
      end if;
    else
      raise exception 'Students can give feedback about trainers and sessions only';
    end if;
  elsif public.has_role(new.author_id, 'trainer') then
    if new.kind <> 'student' then
      raise exception 'Trainers can give feedback about students only';
    end if;
    new.session_id := null;
    if new.target_user_id is null or not exists (
      select 1 from public.batches b join public.batch_students bs on bs.batch_id = b.id
      where b.trainer_id = new.author_id and bs.student_id = new.target_user_id) then
      raise exception 'You can only give feedback about students in your batches';
    end if;
  else
    raise exception 'Only students and trainers can submit feedback';
  end if;
  return new;
end $$;
create trigger feedback_check before insert on public.feedback
  for each row execute function public.check_feedback();

create or replace function public.leave_decision_stamp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is distinct from old.user_id
     or new.from_date is distinct from old.from_date
     or new.to_date is distinct from old.to_date
     or new.reason is distinct from old.reason then
    raise exception 'A leave request cannot be edited, only approved or rejected';
  end if;
  if new.status is distinct from old.status then
    new.decided_by := auth.uid();
    new.decided_at := now();
  end if;
  return new;
end $$;
create trigger leave_decision before update on public.leave_requests
  for each row execute function public.leave_decision_stamp();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.check_batch_trainer() from public, anon, authenticated;
revoke execute on function public.check_batch_student() from public, anon, authenticated;
revoke execute on function public.check_attendance() from public, anon, authenticated;
revoke execute on function public.session_status_stamp() from public, anon, authenticated;
revoke execute on function public.apply_stock_transaction() from public, anon, authenticated;
revoke execute on function public.check_submission() from public, anon, authenticated;
revoke execute on function public.check_feedback() from public, anon, authenticated;
revoke execute on function public.leave_decision_stamp() from public, anon, authenticated;

-- ============ starting rows ============
insert into public.stock_items (name, category, quantity, low_stock_threshold) values
  ('Laptops', 'Computers', 0, 5),
  ('Keyboards', 'Peripherals', 0, 5),
  ('Mice', 'Peripherals', 0, 5),
  ('Projectors', 'Classroom', 0, 1),
  ('Chargers', 'Accessories', 0, 5);
