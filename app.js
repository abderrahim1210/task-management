const express = require('express');
const app = express();
app.use(express.json());
const PORT = process.env.PORT || 6060;
const mongodb = require('mongodb');
const MongoClient = mongodb.MongoClient;
const MongoURL = process.env.MONGODB_URL || 'mongodb://localhost:27017/task-management';
const SECRET_KEY = process.env.TASK_SECRET_KEY || 'TASK_SECRET_KEY';
const jwt = require('jsonwebtoken');

const run = async () => {
    const client = await MongoClient.connect(MongoURL);
    const db = await client.db('task-management');

    app.get('/tasks', async (req, res) => {
        const tasks = await db.collection('tasks').find({}).toArray();
        if (tasks.length === 0) return res.status(200).json({ 'message': 'Tasks collection is empty' });
        return res.status(200).json(tasks);
    });

    app.post('/user/signup', async (req, res) => {
        const { name, email, password } = req.body;
        const users = await db.collection('users').find({}).toArray();
        const ids = users.map(u => u.id);
        const last_id = ids.length > 0 ? Math.max(...ids) : 1;
        const id = last_id + 1;

        if (!name || !email || !password) return res.status(200).json({ 'message': 'All fields is obligatory' });

        const exist = users.find(u => u.email === email);
        if (exist) return res.status(200).json({ 'message': 'User by this email already exist' });

        const payload = { id, email, password };

        db.collection('users').insertOne(payload);

        return res.status(200).json({ 'message': 'Account created successfully', payload });
    });

    app.post('/user/login', async (req, res) => {
        const users = await db.collection('users').find({}).toArray();
        try {
            const { email, password } = req.body;
            const user = users.find(u => u.email === email && u.password === password);
            if (!user) return res.status(404).json({ 'message': 'User not found' });
            const payload = { email, password };
            const token = jwt.sign(payload, SECRET_KEY, { expiresIn: '24h' });
            return res.status(200).json({ 'message': 'You are logged successfully', token });
        } catch (err) {
            return res.status(500).json(err);
        }
    });

    const authenticate = (req, res, next) => {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];

        if (!token) {
            return res.status(404).json({ 'message': 'Token not found' });
        }

        jwt.verify(token, SECRET_KEY, (err, decoded) => {
            if (err) {
                return res.status(403).json({ 'message': err })
            }

            req.user = decoded;
            next();
        })
    }

    app.post('/tasks/create', authenticate, async (req, res) => {
        const { title, description } = req.body;
        const tasks = await db.collection('tasks').find({}).toArray();
        try {
            const ids = tasks.map(t => t.id);
            const id = ids.length > 0 ? Math.max(...ids) : 0;
            const payload = { id: id + 1, title: title, description: description };
            db.collection('tasks').insertOne(payload);
            return res.status(200).json({ 'message': 'Task added successfully' });
        } catch (err) {
            console.log(err);
        }
    });

    app.delete('/tasks/:id', authenticate, async (req, res) => {
        const id = Number(parseInt(req.params.id));
        const tasks = await db.collection('tasks').find({}).toArray();
        try {
            const exist = tasks.find(t => t.id === id);
            if (!exist) return res.status(404).json({ 'message': 'Task not found' });

            db.collection('tasks').deleteOne({ id: id });
            return res.status(200).json({'message':'Task deleted successfully'});
        } catch (err) {
            return res.status(500).json({'message':`Error in ${err}`});
        }
    });

    app.get('/tasks/:id',async (req,res) => {
        const id = Number(parseInt(req.params.id));
        const tasks = await db.collection('tasks').find({}).toArray();
        try{
            const exist = tasks.find(t => t.id === id);
            if (!exist) return res.status(404).json({'message':'Task not found'});
            return res.status(200).json(exist);
        }catch(err){
            return res.status(500).json({'message':`Error in ${err}`});
        }
    });
}

run();


app.listen(PORT, () => {
    console.log(`Server Started ${PORT}`);
});