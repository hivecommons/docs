- The quick-installation FAQ answer no longer recommends piping a script
  fetched from the mutable `refs/heads/main` branch straight into `bash`
  (hivecommons/docs#919). The documented `hivecommons/hivecommons` URL never
  resolved (no such repository exists), so the answer now points at the
  prerequisite check script at a tagged release of the repository that
  actually hosts it and tells readers to download, review, and then run it.
  All nine locale catalogs were updated, and a new message-catalog test keeps
  `curl | shell` commands and mutable `refs/heads` URLs out of every locale.
