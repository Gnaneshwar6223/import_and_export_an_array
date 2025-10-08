const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const app = express();
app.use(express.json());

const databasePath = path.join(__dirname, 'covid19IndiaPortal.db');
let database = null;

const initializeAndDbAndServer = async () => {
  try {
    database = await open({ filename: databasePath, driver: sqlite3.Database });
    app.listen(3000, () => {
      console.log('server is running on http://localhost:3000/');
    });
  } catch (error) {
    console.log(`Database error is ${error}`);
    process.exit(1);
  }
};

initializeAndDbAndServer();

// Authentication Middleware


// API 1: Login
app.post('/login/', async (request, response) => {
  const { username, password } = request.body

  const userDetailsQuery = `
    SELECT * FROM user WHERE username = '${username}';
  `
  const userDetails = await database.get(userDetailsQuery);
  if (userDetails !== undefined) {
    const isPasswordValid = await bcrypt.compare(password, userDetails.password);
    if (isPasswordValid) {
      const payload = { username: username };
      const jwtToken = jwt.sign(payload, 'vivek_secret_key');
      response.send({ jwtToken });
    } else {
      response.status(400).send('Invalid password');
    }
  } else {
    response.status(400).send('Invalid user');
  }
});
function authenticationToken(request, response, next) {
  let jwtToken;
  const authHeader = request.headers.authorization;
  if (authHeader !== undefined) {
    jwtToken = authHeader.split(' ')[1];
  }
  if (jwtToken === undefined) {
    response.status(401).send('Invalid JWT Token');
  } else {
    jwt.verify(jwtToken, 'vivek_secret_key', async (error, payload) => {
      if (error) {
        response.status(401).send('Invalid JWT Token');
      } else {
        next();
      }
    });
  }else {
      response.status(401).send(`Invalid JWT Token`)
  }
}
// Helper Functions
const convertStateDBObject = (objectItem) => ({
  stateId: objectItem.state_id,
  stateName: objectItem.state_name,
  population: objectItem.population
});



// API 2: Get States
app.get('/states/', authenticationToken, async (request, response) => {
  const getStatesQuery = `
    SELECT * FROM state;
  `;
  const getStates = await database.all(getStatesQuery);
  response.send(getStates.map(eachState => convertStateDBObject(eachState)));
});

// API 3: Get State by ID
app.get('/states/:stateId/', authenticationToken, async (request, response) => {
  const { stateId } = request.params;
  const getStateDetailsQuery = `
    SELECT * FROM state WHERE state_id = ${stateId};
  `;
  const getStateDetails = await database.get(getStateDetailsQuery);
  response.send(convertStateDBObject(getStateDetails));
});

// API 4: Add District
app.post('/districts/', authenticationToken, async (request, response) => {
  const { districtName, stateId, cases, cured, active, deaths } = request.body;
  const createDistrictQuery = `
    INSERT INTO district (district_name, state_id, cases, cured, active, deaths)
    VALUES (
        '${districtName}', 
        ${stateId}, 
        ${cases}, 
         ${cured}, 
         ${active}, 
         ${deaths});
  `;
  const createDistrict=await database.run(createDistrictQuery);
  response.send('District Successfully Added');
});

// API 5: Get District by ID
const convertDBObjToDistrict = (objectItem) => (
    return{
        districtId: objectItem.district_id,
        districtName: objectItem.district_name,
        stateId: objectItem.state_id,
        cases: objectItem.cases,
        cured: objectItem.cured,
        active: objectItem.active,
        deaths: objectItem.deaths
});

app.get(
    '/districts/:districtId/', 
    authenticationToken, 
    async (request, response) => {
        const { districtId } = request.params;
        const getDistrictByIdQuery = `
    SELECT * FROM district WHERE district_id = ${districtId};
  `
  
  const getDistrictByIdQueryResponse = 
  await database.get(getDistrictByIdQuery);
  response.send(convertDBObjToDistrict(getDistrictByIdQueryResponse));
});

// API 6: Delete District
app.delete('/districts/:districtId/', authenticationToken, async (request, response) => {
  const { districtId } = request.params;
  const deleteDistrictQuery = `
    DELETE FROM district WHERE district_id = ${districtId};
  `;
  const deleteDistrict=await database.run(deleteDistrictQuery);
  response.send('District Removed');
});

// API 7: Update District
app.put('/districts/:districtId/', authenticationToken, async (request, response) => {
  const { districtId } = request.params;
  const { districtName, stateId, cases, cured, active, deaths } = request.body;
  const updateDistrictQuery = `
    UPDATE district
    SET 
      district_name = '${districtName}',
      state_id = ${stateId},
      cases = ${cases},
      cured = ${cured},
      active = ${active},
      deaths = ${deaths}
    WHERE district_id = ${districtId};
  `;
  await database.run(updateDistrictQuery);
  response.send('District Details Updated');
});

// API 8: Get State Stats
app.get('/states/:stateId/stats/', authenticationToken, async (request, response) => {
  const { stateId } = request.params;
  const getStateByIDStatsQuery = `
    SELECT 
      SUM(cases) AS totalCases,
      SUM(cured) AS totalCured,
      SUM(active) AS totalActive,
      SUM(deaths) AS totalDeaths
    FROM district
    WHERE state_id = ${stateId};
  `;
  const getStateByIDStatsQueryResponse = await database.get(getStateByIDStatsQuery);
  response.send(getStateByIDStatsQueryResponse);
});
module.exports=app