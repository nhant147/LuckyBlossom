-- Roster files identify participants by name, department and company, not employee ID.
-- Keep employee_code nullable for compatibility with any manually entered legacy IDs.

alter table public.participants
  alter column employee_code drop not null;

alter table public.participants
  add column company text check (company is null or char_length(company) <= 160);
