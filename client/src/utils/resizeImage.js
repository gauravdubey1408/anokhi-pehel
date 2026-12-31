const WIDTH = 800;

export const resizeImage = (file) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = (event) => {
      const imageUrl = event.target.result;
      const image = new Image();
      image.src = imageUrl;

      image.onload = () => {
        const canvas = document.createElement("canvas");
        const ratio = WIDTH / image.width;
        canvas.width = WIDTH;
        canvas.height = image.height * ratio;

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            const resizedFile = new File([blob], file.name, {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(resizedFile);
          },
          "image/jpeg",
          0.98
        );
      };
    };
  });
};

export default resizeImage;
