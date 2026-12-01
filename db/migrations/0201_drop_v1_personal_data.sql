-- v2 never shows photos or searches people by real name: remove the v1 copies of that personal data.
update profiles set image = null where image is not null;
update profiles set search_key = '' where search_key <> '';
drop index if exists profiles_search_key_trgm;
