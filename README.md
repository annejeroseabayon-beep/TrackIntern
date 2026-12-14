# TrackIntern

## Run locally

The website needs the API server and the relevant frontend. Start each in a separate terminal from the project root:

1. Start the API with `npm run start:backend` (or `npm --prefix backend start`).
2. Start the website with `npm start`.
3. Open [http://localhost:3000](http://localhost:3000).
4. Start the HR portal with `npm run start:hr` and open [http://localhost:3003](http://localhost:3003).
5. To start the separate admin portal, run `npm run start:admin` and open [http://localhost:3002](http://localhost:3002).

The student website, HR portal, and admin portal use the same backend on port 3001. Student accounts can apply to internship listings and optionally attach a PDF, DOC, or DOCX resume. HR accounts are company-scoped and must be created with an invitation. The separate admin portal manages intern accounts, jobs, and hiring companies; it is not merged with the HR portal.

Keep the backend terminal running while you use either website. If it is stopped, API requests such as login will fail.

Set `HR_PORT` to choose a different HR frontend port; the default is `3003`. Set `ADMIN_PORT` to choose a different admin frontend port; the default is `3002`.

## Creating HR accounts

HR accounts require a one-time invitation for an existing active company. From the project root, run:

```powershell
npm --prefix backend run create:hr-invite -- "Company name"
```

Share the invitation code printed in the terminal with the HR account holder. The code expires after seven days and is entered on the HR signup page at [http://localhost:3003/signup](http://localhost:3003/signup).

## Available frontend scripts

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm run start:hr`

Runs the separate HR portal with its own login, signup, dashboard, and company-scoped applicant review pages in development mode on port `3003` by default.

### `npm run start:admin`

Runs the separate administrator portal in development mode on port `3002` by default.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
