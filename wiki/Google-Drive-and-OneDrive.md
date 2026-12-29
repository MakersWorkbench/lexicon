Lexicon can back up to your Google Drive or OneDrive, and share an asset from there with a link. It keeps to a folder of its own named **Lexicon**.

Want less to set up? A [USB drive or iCloud Drive](Backup) needs no registration.

## Assets that are already in a drive

For those you need nothing on this page. Install Google Drive for desktop or OneDrive on your computer, and add the synced folder as a [game](Adding-Games) or as [downloaded assets](Adding-Games#downloaded-assets). Make sure the files are kept on the computer and not only online.

## Why it needs a client id

Google and Microsoft want to know which app is asking. Lexicon does not have a shared registration yet, so you make your own. It is free, takes about ten minutes, and you do it once.

Their pages change now and then, so a button may have another name than here.

### Google Drive

1. Open the [Google Cloud console](https://console.cloud.google.com) and make a project.
2. Under **APIs and Services, Library**, find **Google Drive API** and enable it.
3. Open **Google Auth Platform** and fill in the app name and your email address. Choose **External** as the audience.
4. Under **Data Access**, add the scope `https://www.googleapis.com/auth/drive.file`. It gives access only to files Lexicon makes.
5. Under **Audience**, choose **Publish app**. While it says **Testing**, Google ends your sign-in every 7 days.
6. Under **Clients**, make a client of the type **Desktop app**. Copy its client id and client secret.

### OneDrive

1. Open **App registrations** in the [Microsoft Entra admin center](https://entra.microsoft.com) and choose **New registration**. A personal account may first be asked to sign up for Azure.
2. For account types, choose the one that includes any organization and personal Microsoft accounts.
3. For the redirect address choose **Public client/native (mobile and desktop)**, and type `http://localhost`.
4. Register, and copy the **Application (client) ID**. It needs no secret.

A work or school account may need its administrator to allow the app.

## Connect

1. In Lexicon choose **Backup**, then **Enter a client id** under the service.
2. Choose **Connect**. The service's own sign-in page opens. Lexicon never sees your password.

Or from a terminal. It asks for Google's client secret without showing it:

```
lexicon cloud-setup google <client id>
lexicon cloud-connect google
```

## Back up

Choose **Back up now**. The first time takes a while, because everything is sent. If it is interrupted, start it again and it goes on. Later ones send only what is new.

```
lexicon cloud-backup google --dry
lexicon cloud-backup google
```

[Bring a backup back](Backup#bring-a-backup-back) explains the way back.

## Share an asset

On an asset's **Share** tab choose **Make a link**, and choose where to upload it. **Anyone with the link can download the file.**

It works until you stop sharing it, under **Backup, shared files**. An S3 link ends by itself instead.

For OneDrive links, Microsoft asks you to allow access to all your files, because it offers nothing narrower. Lexicon asks for that only when you make the first link. Some work accounts do not allow public links.

## Where the sign-in is kept

In your operating system's secure storage, like every other [secret](Security-and-Secrets). **Disconnect** forgets it. The files in your drive stay. To take away the permission as well, remove Lexicon in your Google or Microsoft account's security settings.
