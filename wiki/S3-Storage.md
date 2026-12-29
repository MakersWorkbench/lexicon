Connect a storage bucket to share assets by link and to back up every version. Amazon S3, Cloudflare R2, Backblaze B2, MinIO, Railway buckets and other S3-compatible storage work.

For something simpler, see [Backup](Backup) for USB drives and iCloud, and [Google Drive and OneDrive](Google-Drive-and-OneDrive).

## Set up

**1. Make a bucket** with your provider, and keep it private. Lexicon shares through links that expire, so nothing needs to be public.

**2. Make a key** that can only use that bucket. It needs to list, read, write and delete objects. On AWS, this policy is enough:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::my-assets" },
    { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::my-assets/lexicon/*" }
  ]
}
```

**3. Give Lexicon the key** in one of these ways. Lexicon never writes it down.

- **An AWS profile:** run `aws configure --profile lexicon`, then add `--profile lexicon` in step 4.
- **Environment variables:** `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.
- **Files:** `AWS_ACCESS_KEY_ID_FILE` and `AWS_SECRET_ACCESS_KEY_FILE`, for Docker secrets.

**4. Name the bucket:**

```
lexicon s3-setup my-assets --region us-east-1
lexicon s3-status
```

For anything other than AWS, add the address your provider gives you:

| Provider | Options |
| --- | --- |
| Cloudflare R2 | `--endpoint https://ACCOUNT_ID.r2.cloudflarestorage.com --region auto` |
| Backblaze B2 | `--endpoint https://s3.REGION.backblazeb2.com --region REGION` |
| MinIO | `--endpoint https://your-server:9000 --path-style` |

## Share an asset by link

On the **Share** tab choose **Make a link**. If Google Drive or OneDrive is connected too, choose **S3 bucket**. Or:

```
lexicon share <id> --hours 24
```

Lexicon packs the asset with its textures, uploads it, and gives you a link. It lasts 72 hours unless you say otherwise, and 7 days at most. **Anyone with the link can download the file until then.** To stop it sooner:

```
lexicon s3-shares
lexicon s3-unshare <key>
```

An expired link stops working, but the file stays in the bucket until you remove it. Many providers can delete old files under `lexicon/shared/` for you with a lifecycle rule.

## Back up every version

Choose **Backup** in the list on the left, or:

```
lexicon backup --dry
lexicon backup
```

`--dry` says how much would be sent. A backup skips what is already there, so later ones are quick. It includes versions, tags, collections and notes on assets. It includes the code of [playables](Playables) and [maps](Maps), but leaves out code files that hold a key and names them. It does not include Obsidian notes.

## Bring a backup back

On a new computer, set up the bucket and run:

```
lexicon s3-fetch-backup
```

Lexicon fetches whatever is missing and merges tags and notes. Then add your games as usual.

## Save space on a hosted Lexicon

A [hosted copy](Local-and-Hosted) with the same bucket fetches files from it when they are needed.

## If it does not connect

`lexicon s3-status` says why. The usual causes are a missing `--region`, a missing `--path-style` for MinIO, or a key that may not use this bucket. Lexicon insists on `https`. For storage on your own private network, set `LEXICON_S3_INSECURE=true`.
