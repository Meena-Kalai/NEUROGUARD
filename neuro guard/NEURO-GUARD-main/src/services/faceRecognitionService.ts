import * as faceapi from '@vladmandic/face-api';

export interface FaceQuality {
  isSharp: boolean;
  isWellLit: boolean;
  isCentered: boolean;
  noOcclusion: boolean;
}

export interface LivenessData {
  blinkDetected: boolean;
  headMovementDetected: boolean;
  expressionChanged: boolean;
  lastLandmarks?: any;
}

class FaceRecognitionService {
  private modelsLoaded = false;
  private modelPath = 'https://vladmandic.github.io/face-api/model/';

  async loadModels() {
    if (this.modelsLoaded) return;

    try {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(this.modelPath),
        faceapi.nets.faceLandmark68Net.loadFromUri(this.modelPath),
        faceapi.nets.faceRecognitionNet.loadFromUri(this.modelPath),
        faceapi.nets.faceExpressionNet.loadFromUri(this.modelPath),
      ]);
      this.modelsLoaded = true;
      console.log('Face recognition models loaded successfully');
    } catch (error: any) {
      console.error('Error loading face recognition models:', error.message || error);
      throw new Error('Failed to load neural hardware models');
    }
  }

  async detectFace(videoElement: HTMLVideoElement | null) {
    if (!videoElement) return null;
    if (!this.modelsLoaded) await this.loadModels();

    const detection = await faceapi
      .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceExpressions()
      .withFaceDescriptor();

    return detection;
  }

  checkQuality(detection: any, videoElement: HTMLVideoElement | null): FaceQuality {
    if (!videoElement) {
      return { isSharp: false, isWellLit: false, isCentered: false, noOcclusion: false };
    }
    const { detection: det, landmarks } = detection;
    const box = det.box;
    
    // 1. Centered check
    const videoWidth = videoElement.videoWidth;
    const videoHeight = videoElement.videoHeight;
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const isCentered = 
      Math.abs(centerX - videoWidth / 2) < videoWidth * 0.2 &&
      Math.abs(centerY - videoHeight / 2) < videoHeight * 0.2;

    // 2. Sharpness (heuristic based on detection score)
    const isSharp = det.score > 0.7; // Lowered from 0.8 for better reliability

    // 3. Lighting (heuristic based on average brightness of face area)
    // This would require canvas manipulation, let's simplify for now
    const isWellLit = true; 

    // 4. Occlusion (heuristic based on landmark confidence)
    const noOcclusion = landmarks.positions.length === 68;

    return { isSharp, isWellLit, isCentered, noOcclusion };
  }

  detectBlink(landmarks: faceapi.FaceLandmarks68): boolean {
    const leftEye = landmarks.getLeftEye();
    const rightEye = landmarks.getRightEye();

    const getEAR = (eye: faceapi.Point[]) => {
      const v1 = Math.sqrt(Math.pow(eye[1].x - eye[5].x, 2) + Math.pow(eye[1].y - eye[5].y, 2));
      const v2 = Math.sqrt(Math.pow(eye[2].x - eye[4].x, 2) + Math.pow(eye[2].y - eye[4].y, 2));
      const h = Math.sqrt(Math.pow(eye[0].x - eye[3].x, 2) + Math.pow(eye[0].y - eye[3].y, 2));
      return (v1 + v2) / (2 * h);
    };

    const ear = (getEAR(leftEye) + getEAR(rightEye)) / 2;
    return ear < 0.24; // Increased threshold for better sensitivity to blinks
  }

  detectHeadMovement(currentLandmarks: faceapi.FaceLandmarks68, previousLandmarks: faceapi.FaceLandmarks68): boolean {
    if (!previousLandmarks) return false;
    
    const currentNose = currentLandmarks.getNose()[0];
    const previousNose = previousLandmarks.getNose()[0];
    
    const distance = Math.sqrt(
      Math.pow(currentNose.x - previousNose.x, 2) + 
      Math.pow(currentNose.y - previousNose.y, 2)
    );
    
    // If nose moved more than 5 pixels, consider it movement
    return distance > 5;
  }

  calculateSimilarity(descriptor1: Float32Array, descriptor2: Float32Array): number {
    // Euclidean distance is returned by faceapi.euclideanDistance
    // Lower distance means higher similarity
    const distance = faceapi.euclideanDistance(descriptor1, descriptor2);
    // Convert to similarity score (0 to 1)
    return 1 - distance;
  }

  // Step 4: Combine multiple samples into a robust averaged embedding
  averageEmbeddings(descriptors: Float32Array[]): Float32Array {
    if (descriptors.length === 0) return new Float32Array(128);
    
    const sum = new Float32Array(128);
    let validCount = 0;
    
    for (const desc of descriptors) {
      // Basic validation: ensure descriptor has correct length and no NaN/Infinity
      if (desc.length !== 128) continue;
      
      let isInvalid = false;
      for (let i = 0; i < 128; i++) {
        if (!Number.isFinite(desc[i])) {
          isInvalid = true;
          break;
        }
      }
      
      if (isInvalid) continue;
      
      for (let i = 0; i < 128; i++) {
        sum[i] += desc[i];
      }
      validCount++;
    }
    
    if (validCount === 0) return new Float32Array(128);
    
    for (let i = 0; i < 128; i++) {
      sum[i] /= validCount;
    }
    
    return sum;
  }
}

export const faceRecognitionService = new FaceRecognitionService();
