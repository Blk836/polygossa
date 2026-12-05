alter table writing_tests add column if not exists kind varchar(8) not null default 'TEST'
    check (kind in ('TEST', 'FREE', 'TOPIC'));
alter table writing_tests alter column kind drop default;
alter table writing_tests alter column deadline drop not null;
alter table writing_tests alter column level drop not null;
alter table writing_tests alter column prompt_id drop not null;
alter table writing_tests alter column situation drop not null;
alter table writing_tests add column if not exists fixes_json text;
alter table writing_tests add column if not exists finished_at timestamp(6) with time zone;
create index if not exists idx_writing_tests_user_language on writing_tests (user_id, language, started_at);

alter table ai_job_usage drop constraint if exists ai_job_usage_job_check;
alter table ai_job_usage add constraint ai_job_usage_job_check
    check ((job in ('DEFINITION','EXAMPLE','TRANSLATION','WRITING_FEEDBACK','WRITING_GRADE','WRITING_CHECK',
                    'WORD_MEANING','CONTENT_REVIEW','TOPIC_TAGS','TRANSCRIPT_TIDY','PERSON_NAMES','NOT_WORDS')));
