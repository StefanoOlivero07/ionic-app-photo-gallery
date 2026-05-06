import { inject, Injectable } from '@angular/core';
// CHANGE: Add the following import
import { Camera, CameraDirection, MediaResult } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Platform } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';

@Injectable({
  providedIn: 'root',
})
export class PhotoService {
  public platform: Platform = inject(Platform);

  // Chiave per reperire le foto memorizzate nel local storage del browser
  private PHOTO_STORAGE: string = "photos";

  public photos: UserPhoto[] = [];

  public async addNewToGallery() {
    // Scattiamo una foto
    const capturedPhoto = await Camera.takePhoto({
      "cameraDirection": CameraDirection.Front,
      "quality": 100
    });

    const savedImageFile = await this.savePicture(capturedPhoto);

    // Memorizziamo la foto scattata (unshift è come push ma aggiunge il nuovo elemento all'inizio dell'array)
    this.photos.unshift(savedImageFile);

    // console.log(this.photos);

    Preferences.set({
      "key": this.PHOTO_STORAGE,
      "value": JSON.stringify(this.photos)
    });
  }

  private async savePicture(capturedPhoto: MediaResult) {
    let base64Data: string | Blob;

    if (this.platform.is("hybrid")) {
      // Sono su dispositivo
      const file = await Filesystem.readFile({
        "path": capturedPhoto.uri!
      });
      base64Data = file.data;
    }
    else {
      // Sono su web browser
      const response = await fetch(capturedPhoto.webPath!);
      const blob = await response.blob();
      base64Data = (await this.convertBlobToBase64(blob)) as string;
    }

    const fileName: string = Date.now() + ".jpeg";
    const savedFile = await Filesystem.writeFile({
      "path": fileName,
      "data": base64Data,
      "directory": Directory.Data
    });

    if (this.platform.is('hybrid')) {
      // Display the new image by rewriting the 'file://' path to HTTP
      return {
        filePath: savedFile.uri,
        webViewPath: Capacitor.convertFileSrc(savedFile.uri),
      };
    } else {
      // Use webPath to display the new image instead of base64 since it's
      // already loaded into memory
      return {
        filePath: fileName,
        webViewPath: capturedPhoto.webPath,
      };
    }
  }

  private convertBlobToBase64(blob: Blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        resolve(reader.result);
      };
      reader.readAsDataURL(blob);
    });
  }

  public async loadSaved() {
    const { value: photoList } = await Preferences.get({ key: this.PHOTO_STORAGE });
    this.photos = (photoList ? JSON.parse(photoList) : []) as UserPhoto[];

    if (!
      this.platform.is("hybrid")) {
        // Solo se NON sono su un dispositivo fisico, ma su web Browser
        for (let photo of this.photos) {
          // Read each saved photo's data from the Filesystem
          const readFile = await Filesystem.readFile({
            path: photo.filePath,
            directory: Directory.Data,
          });
    
          // Web platform only: Load the photo as base64 data
          photo.webViewPath = `data:image/jpeg;base64,${readFile.data}`;
        }
    }
  }
}

export interface UserPhoto {
  filePath: string;
  webViewPath?: string;
}
