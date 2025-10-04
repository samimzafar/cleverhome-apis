import admin from "firebase-admin";

// Define the service account credentials directly in the code
const serviceAccount = {
  "type": "service_account",
  "project_id": "pro-equinox-460522-m6",
  "private_key_id": "68de08977c20030f7e89e56f22232b3d9f09a58f",
  "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDfp0Tp8Ph1mPZ9\nHzXJlTa15hlaXoOPFWuEe5vDJZ1VM46LobScS7FK68T6+s8EEBvuKF1x6Pycabmv\nmFJAwTZmVNQwqhtgEMNRzHkyeHRbTj4PD93b7VgMYGVPLcZ3GrIKMTF4NKpszQCI\nPvkV/5C2sNnswu0Q2M8ae5qU9fP5m8gmHLsbytcrulCs8w6gnwChy896992KREPA\nP6J0h/5t8ja3dRyFKrdTNWVKCTh0yKGmt3orDVbUn9X34wGKs+3lxJk8zYnWJE1i\ngYnifNn5UgVQHcZWjTWGnmkmlaaEKyN7oyFSWnMaICCANkCYeDTclhTOeybGVgG8\ncvYOK4DpAgMBAAECggEAA/8uyxfVyNlOfaJ6g1KIUdryA2gOQrnh57rUrdyPCmjX\nL7/M3DUXK+t+4/LHTTamTX5AclfdpUQdVDQYvx0jXXbLKt695wsivJ58j0EoXJ7P\nPgOqTTvCJMio8nWQJCDvLtugj7FHy34kjxw2E+J42pUgIsY2c/uez9z7QH4NFsDo\n6f1EQVasjfuEIEpW4nEidRsMsuJiWK1cDPuYMo1FFlZDujOMdI6as6FjPxog7cCb\nsdNAI1X1bx5DI+dAKX44qk0ngLjJ4zhUtWPzeKTva4kUzHWaYUYMZ/h3AlNF0cGV\nucDB6pJzDnEr7umsGNlt/rmVMf+O+eTkgT8TTGDDpQKBgQD+kghGJ+HsFAhcP08C\nwpI5eIX2x43Z6V84BM63w98jKUURkYWbdxhluxSGWk5w3w/8DkV/WgeQa4TZcFLU\n1lsT/PdnZ0wpwWmDos1c9ecZK3BPK1RzO71UTvojvga37W9/N8q+cVEzu/xOthGp\nfxXVXAM9oLSEOK4rdiy6MjWtkwKBgQDg6Mp2fVqqDMU51zvS3XgvA9L5cWx8xPxB\nVE7RdiLid9PHyoH4TGoIdPTxWWv2w90r8u444pFH9CF3sciN/XLeIIUa7gW0A8qZ\n65gWidDlPo+M/dm7ywPkl16MNygbXz5td04nxROzk/sKlTFswksJ4ida5ZkdorpU\nToNlul1FEwKBgQDbh4tjFJmbQFtFUcMNGkWHEgxUmBoXxUy7vkmV52/RnpFVaSzS\nuI1tjTtR8Sab54CdWKFOBZFoVZAnAtoreP7p6chgf5AKoiQfxJFcjSJRbkhXvYIC\nLY5D2ieUExcwHa19A9vvB0GDX6VhK1ln1ZQ6fjK9PoztSQPJrws7NnlbyQKBgH2v\nmfU9eD0vhcgdD8F3IoKjkHL1f7r6Gj4n7yP+8N++Nwufj6JCkb7IHVoCruLn8eFt\nkNMZSjb7pvhM0dcHm/mmErxJ58YBmGcL0aJGwgZaP7563gKkITjNnnidGjyxrSFf\nWr2+1JO2TsRLO6ObsHOFfpi9ViPJnHcgqS1gSF8hAoGBAIUmrRqJi9mE4Gu2Q+6l\n9iPynOpDUgR9EO8nnP1XCbdBPq10c5sQ+hyBMYSLeaB2yyqtkgDP2Spc5gonyeBM\nGgF64ccayqmWCk79GfPYEFDe2oms4z3LXeQ9HHlwZITFYgrucZPtL4IESHFYIGY+\nKTDEmiyCmUQJN1Oxk2AS3U9+\n-----END PRIVATE KEY-----\n",
  "client_email": "firebase-adminsdk-fbsvc@pro-equinox-460522-m6.iam.gserviceaccount.com",
  "client_id": "114910003087640634194",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-fbsvc%40pro-equinox-460522-m6.iam.gserviceaccount.com",
  "universe_domain": "googleapis.com"
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount as admin.ServiceAccount),
  });
}

export default admin;