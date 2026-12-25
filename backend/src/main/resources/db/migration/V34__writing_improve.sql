alter table writing_tests add column if not exists strengthening boolean not null default false;
alter table writing_tests add column if not exists improve_json text;

alter table ai_job_usage drop constraint if exists ai_job_usage_job_check;
alter table ai_job_usage add constraint ai_job_usage_job_check
    check ((job in ('DEFINITION','EXAMPLE','TRANSLATION','WRITING_FEEDBACK','WRITING_GRADE','WRITING_CHECK',
                    'WRITING_SUGGEST','WORD_MEANING','CONTENT_REVIEW','TOPIC_TAGS','TRANSCRIPT_TIDY','PERSON_NAMES',
                    'NOT_WORDS')));
