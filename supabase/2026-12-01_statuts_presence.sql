-- Statuts de présence : ajout de « U15R1 » (called_u15r1). « called_u15 » correspond à U15D2.
-- Statuts possibles : present, absent, not_called (non convoqué), injured (blessé), called_u15 (U15D2), called_u15r1 (U15R1).
-- Relançable sans risque.

alter table public.session_attendance drop constraint if exists session_attendance_status_check;
alter table public.session_attendance add constraint session_attendance_status_check
  check (status in ('present', 'absent', 'not_called', 'injured', 'called_u15', 'called_u15r1'));
