-- Record check (Khewat Proof Engine): store the three questions and the typed mutations as a case input module.
alter table public.case_inputs drop constraint if exists case_inputs_module_check;
alter table public.case_inputs add constraint case_inputs_module_check
  check (module in ('housing','pmay','scheme_profile','money','value','consents','checks','proof'));
