- The skins storefront's vote, rating, report and publish requests now match
  the hub API: the session's `user`/`csrf` fields, the `X-Hive-CSRF` header and
  the rating's `review` body are used, and the Downvote button is gone because
  the hub records upvotes only (hivecommons/docs#939). Previously every
  mutation was refused and a downvote would have been counted as an upvote.
