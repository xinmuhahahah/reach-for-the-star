// 关卡配置
const LEVELS = [
    {
        level: 1,
        targetScore: 100,
        allowedStarTypes: ['blue', 'green'], // 只允许蓝色和绿色
        yellowStarSpawnRate: 0, // 黄色星星出现概率为0
        yellowStarSpeedMultiplier: 1, // 黄色星星速度倍数
        yellowStarRequirement: 0 // 不需要收集黄色星星
    },
    {
        level: 2,
        targetScore: 300,
        allowedStarTypes: ['blue', 'green', 'yellow'], // 允许所有类型
        yellowStarSpawnRate: 0.3, // 黄色星星出现概率降低（30%）
        yellowStarSpeedMultiplier: 1.5, // 黄色星星速度加快1.5倍
        yellowStarRequirement: 10 // 必须收集10颗黄色星星
    },
    {
        level: 3,
        targetScore: 900,
        allowedStarTypes: ['blue', 'green', 'yellow'], // 允许所有类型
        yellowStarSpawnRate: 0.2, // 黄色星星出现概率进一步降低（20%）
        yellowStarSpeedMultiplier: 2, // 黄色星星速度加快2倍
        yellowStarRequirement: 20 // 必须收集20颗黄色星星
    }
];

// 游戏配置
const CONFIG = {
    TIME_LIMIT: 60, // 秒
    MAX_HEALTH: 3,//最大生命值
    GRAVITY: 0.8,//重力
    JUMP_STRENGTH: -15,//跳跃力度
    PLAYER_SPEED: 5,//玩家移动速度
    OBSTACLE_SPEED: 2,//障碍物移动速度
    PLAYER_SCALE: 0.0875, // 玩家图片缩放比例（8.75%，再缩小2倍）
    GROUND_OFFSET: 50, // 地面距离画布底部的距离（值越小，地面越靠下）
    STAR_SPAWN_RATE: 0.08, // 每帧生成星星的概率
    MIN_STARS_ON_SCREEN: 7, // 屏幕上最少保持的星星数量
    OBSTACLE_SPAWN_RATE: 0.005, // 每帧生成障碍物的概率
    STAR_TYPES: [
        { id: 'yellow', color: '#FFD700', score: 6, size: 20, points: 6 }, // 黄色星星 - 六角星
        { id: 'blue', color: '#4169E1', score: 5, size: 18, points: 5 }, // 蓝色星星 - 五角星
        { id: 'green', color: '#90EE90', score: 4, size: 18, points: 4 }  // 绿色星星 - 四角星
    ]
};

// 游戏状态
const gameState = {
    currentLevel: 1, // 当前关卡
    score: 0,
    yellowStarCount: 0, // 收集的黄色星星数量
    timeLeft: CONFIG.TIME_LIMIT,
    health: CONFIG.MAX_HEALTH,
    isPlaying: false,
    isPaused: false,
    lastTime: 0,
    npcDialogStartTime: 0, // 对话开始时间
    npcDialogDuration: 3000, // 对话显示时长（毫秒）
    npcDialogShown: false // 对话是否已显示过
};

// 获取当前关卡配置
function getCurrentLevelConfig() {
    return LEVELS[gameState.currentLevel - 1] || LEVELS[0];
}

// 游戏对象
const player = {
    x: 50,
    y: 400,
    width: 30,
    height: 40,
    velocityX: 0,
    velocityY: 0,
    onGround: false,
    onOrangeObstacle: false, // 是否站在橙色方块上
    canDoubleJump: false, // 是否可以二段跳
    hasDoubleJumped: false, // 是否已经二段跳
    color: '#4169E1',
    // 动画相关属性
    currentFrame: 0, // 当前动画帧索引
    frameTimer: 0, // 帧计时器
    frameInterval: 150, // 每帧切换间隔（毫秒）
    facingRight: true // 面向方向（true=右，false=左）
};

const stars = [];
const obstacles = [];

// Canvas 设置
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 背景图片
const bgImage = new Image();
bgImage.src = 'img/bg.png';
bgImage.onerror = () => {
    console.error('背景图片加载失败:', bgImage.src);
};
bgImage.onload = () => {
    console.log('背景图片加载成功');
};

// 背景音乐
const bgMusic = new Audio('Cozy Pixel Village.mp3');
bgMusic.loop = true; // 循环播放
bgMusic.volume = 0.5; // 设置音量为50%
bgMusic.onerror = () => {
    console.error('背景音乐加载失败:', bgMusic.src);
};
bgMusic.onloadstart = () => {
    console.log('背景音乐开始加载');
};
bgMusic.oncanplay = () => {
    console.log('背景音乐可以播放');
};

// NPC（小狐狸）
const foxImage = new Image();
// 添加时间戳避免缓存，确保图片更新后能正确加载
foxImage.src = 'img/fox.png?' + new Date().getTime();
foxImage.onerror = () => {
    console.error('狐狸图片加载失败:', foxImage.src);
    // 如果加载失败，尝试不带时间戳的路径（兼容某些服务器配置）
    foxImage.src = 'img/fox.png';
};
foxImage.onload = () => {
    console.log('狐狸图片加载成功');
    // 狐狸大小与玩家一致，使用相同的缩放比例
    if (foxImage.width > 0 && foxImage.height > 0) {
        npcFox.width = Math.round(foxImage.width * CONFIG.PLAYER_SCALE);
        npcFox.height = Math.round(foxImage.height * CONFIG.PLAYER_SCALE);
        console.log(`狐狸原始尺寸: ${foxImage.width}x${foxImage.height}`);
        console.log(`狐狸尺寸设置为（缩放后）: ${npcFox.width}x${npcFox.height}`);
        // 更新NPC位置
        layoutNpc();
    }
};

const npcFox = {
    x: 0,
    y: 0,
    width: 30, // 临时默认值，加载后会被更新
    height: 40 // 临时默认值，加载后会被更新
};

function layoutNpc() {
    // 第一关不显示狐狸
    if (gameState.currentLevel === 1) return;
    
    const groundY = canvas.height - CONFIG.GROUND_OFFSET;
    // 右侧靠里一点，避免贴边
    npcFox.x = Math.max(20, canvas.width - npcFox.width - 40);
    npcFox.y = groundY - npcFox.height;
}

// 玩家动画帧图片
const playerFrames = {
    idle: null,        // pri_run_01 - 待机
    run: [],           // pri_run_01, pri_run_02, pri_run_04 - 移动
    jump: null         // pri_run_03 - 跳跃
};

// 加载玩家动画帧
let playerFramesLoaded = 0;
const totalFramesToLoad = 4; // 总共4张图片（01, 02, 03, 04）

// 待机帧（pri_run_01）
playerFrames.idle = new Image();
playerFrames.idle.src = 'img/pri_run_01.png';
playerFrames.idle.onload = () => {
    console.log('待机帧加载成功');
    playerFramesLoaded++;
    checkFramesLoaded();
};
playerFrames.idle.onerror = () => {
    console.error('待机帧加载失败:', playerFrames.idle.src);
};

// 移动帧序列（pri_run_01, pri_run_02, pri_run_04）
// 第一帧使用待机帧（pri_run_01），避免重复加载
playerFrames.run.push(playerFrames.idle);

// 加载移动序列的其他帧（pri_run_02, pri_run_04）
const runFramePaths = [
    'img/pri_run_02.png',
    'img/pri_run_04.png'
];
runFramePaths.forEach((path) => {
    const img = new Image();
    img.src = path;
    img.onload = () => {
        console.log('移动帧加载成功:', path);
        playerFramesLoaded++;
        checkFramesLoaded();
    };
    img.onerror = () => {
        console.error('移动帧加载失败:', path);
    };
    playerFrames.run.push(img);
});

// 跳跃帧（pri_run_03）
playerFrames.jump = new Image();
playerFrames.jump.src = 'img/pri_run_03.png';
playerFrames.jump.onload = () => {
    console.log('跳跃帧加载成功');
    playerFramesLoaded++;
    checkFramesLoaded();
};
playerFrames.jump.onerror = () => {
    console.error('跳跃帧加载失败:', playerFrames.jump.src);
};

// 检查所有帧是否加载完成
function checkFramesLoaded() {
    console.log(`已加载 ${playerFramesLoaded}/${totalFramesToLoad} 帧`);
    if (playerFramesLoaded === totalFramesToLoad) {
        console.log('所有动画帧加载完成！');
        // 所有帧加载完成后，设置玩家尺寸（优先使用第一帧的尺寸，并应用缩放）
        const firstFrame = playerFrames.idle;
        if (firstFrame && firstFrame.width > 0 && firstFrame.height > 0) {
            // 应用缩放比例，缩小图片尺寸
            player.width = Math.round(firstFrame.width * CONFIG.PLAYER_SCALE);
            player.height = Math.round(firstFrame.height * CONFIG.PLAYER_SCALE);
            console.log(`原始图片尺寸: ${firstFrame.width}x${firstFrame.height}`);
            console.log(`玩家尺寸设置为（缩放后）: ${player.width}x${player.height}`);
        } else {
            // 如果图片尺寸无效，保持默认尺寸
            console.warn('图片尺寸无效，使用默认尺寸');
            player.width = player.width || 30;
            player.height = player.height || 40;
        }
        // 如果canvas已初始化，更新玩家位置
        if (canvas.width && canvas.height) {
            const groundY = canvas.height - CONFIG.GROUND_OFFSET;
            player.y = groundY - player.height;
        }
    }
}

// 设置canvas尺寸
function resizeCanvas() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const groundY = canvas.height - CONFIG.GROUND_OFFSET;
    // 确保玩家尺寸有效
    if (player.height <= 0) {
        player.height = 40;
    }
    player.y = groundY - player.height; // 地面位置
    layoutNpc();
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// NPC 对话（气泡DOM覆盖在canvas上）
const npcDialogEl = document.getElementById('npc-dialog');
const npcDialogTextEl = document.getElementById('npc-dialog-text');

function getNpcDialogText() {
    const levelConfig = getCurrentLevelConfig();
    let text = `你好！\n第${gameState.currentLevel}关目标：${levelConfig.targetScore}分`;
    if (levelConfig.yellowStarRequirement > 0) {
        text += `\n并收集${levelConfig.yellowStarRequirement}颗黄色星星`;
    }
    return text;
}

// 开始播放NPC对话
function startNpcDialog() {
    // 第一关不显示对话
    if (gameState.currentLevel === 1) {
        gameState.npcDialogShown = true;
        return;
    }
    
    if (!npcDialogEl || !npcDialogTextEl) return;
    
    // 确保NPC位置已设置
    layoutNpc();
    
    gameState.npcDialogStartTime = performance.now();
    gameState.npcDialogShown = false;
    
    // 设置对话文本
    npcDialogTextEl.textContent = getNpcDialogText();
    
    // 延迟一小段时间确保DOM已更新，然后定位并显示对话气泡
    setTimeout(() => {
        updateNpcDialogPosition();
        npcDialogEl.style.display = 'block';
    }, 50);
}

// 更新对话气泡位置
function updateNpcDialogPosition() {
    if (!npcDialogEl) return;
    
    // 确保NPC位置已设置
    if (npcFox.x === 0 && npcFox.y === 0) {
        layoutNpc();
    }
    
    // 获取canvas相对于canvas-wrapper的位置
    const canvasRect = canvas.getBoundingClientRect();
    const wrapperRect = canvas.parentElement.getBoundingClientRect();
    
    // 计算缩放比例
    const scaleX = canvasRect.width / canvas.width;
    const scaleY = canvasRect.height / canvas.height;
    
    // 气泡定位：在狐狸头顶偏左一点
    // 气泡应该显示在狐狸头顶上方，距离约80像素
    const bubbleX = npcFox.x + npcFox.width * 0.2;
    const bubbleY = npcFox.y - 80; // 调整距离，使气泡在狐狸头顶
    
    // 转换为相对于canvas-wrapper的坐标
    const relativeX = bubbleX * scaleX + (canvasRect.left - wrapperRect.left);
    const relativeY = bubbleY * scaleY + (canvasRect.top - wrapperRect.top);
    
    npcDialogEl.style.left = `${relativeX}px`;
    npcDialogEl.style.top = `${relativeY}px`;
}

function updateNpcDialog() {
    if (!npcDialogEl || !npcDialogTextEl) return;
    
    // 第一关不显示对话气泡
    if (gameState.currentLevel === 1) {
        npcDialogEl.style.display = 'none';
        return;
    }
    
    if (!gameState.isPlaying || gameState.isPaused) {
        npcDialogEl.style.display = 'none';
        return;
    }

    // 如果对话已播放完毕，隐藏对话和狐狸
    if (gameState.npcDialogShown) {
        npcDialogEl.style.display = 'none';
        return;
    }

    // 检查对话是否还在播放中
    const currentTime = performance.now();
    const elapsedTime = currentTime - gameState.npcDialogStartTime;
    
    // 如果对话还没开始（startTime为0），不显示
    if (gameState.npcDialogStartTime === 0) {
        npcDialogEl.style.display = 'none';
        return;
    }
    
    if (elapsedTime >= gameState.npcDialogDuration) {
        // 对话播放完毕，隐藏对话和狐狸
        gameState.npcDialogShown = true;
        npcDialogEl.style.display = 'none';
        return;
    }

    // 对话播放中，持续更新气泡位置（跟随canvas缩放和NPC位置）
    updateNpcDialogPosition();
    // 确保气泡可见
    if (npcDialogEl.style.display !== 'block') {
        npcDialogEl.style.display = 'block';
    }
}

function drawNpc() {
    // 第一关不显示狐狸
    if (gameState.currentLevel === 1) return;
    
    // 对话播放完毕后，狐狸消失
    if (gameState.npcDialogShown) return;
    
    // 兜底：没加载好就画个占位
    if (foxImage.complete && foxImage.naturalWidth > 0) {
        ctx.drawImage(foxImage, npcFox.x, npcFox.y, npcFox.width, npcFox.height);
    } else {
        ctx.fillStyle = '#FF7A00';
        ctx.fillRect(npcFox.x, npcFox.y, npcFox.width, npcFox.height);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.strokeRect(npcFox.x, npcFox.y, npcFox.width, npcFox.height);
    }
}

// 键盘控制
const keys = {};

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ') {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// 星星类
class Star {
    constructor() {
        const levelConfig = getCurrentLevelConfig();
        
        // 根据关卡配置选择可用的星星类型
        let availableTypes = CONFIG.STAR_TYPES.filter(type => 
            levelConfig.allowedStarTypes.includes(type.id)
        );
        
        // 根据关卡配置选择星星类型
        let selectedType;
        
        // 检查是否允许生成黄色星星，以及是否命中黄色星星生成概率
        const canSpawnYellow = availableTypes.some(t => t.id === 'yellow');
        const shouldSpawnYellow = canSpawnYellow && 
                                   levelConfig.yellowStarSpawnRate > 0 && 
                                   Math.random() < levelConfig.yellowStarSpawnRate;
        
        if (shouldSpawnYellow) {
            // 生成黄色星星
            selectedType = availableTypes.find(t => t.id === 'yellow');
        } else {
            // 从非黄色星星类型中选择
            const nonYellowTypes = availableTypes.filter(t => t.id !== 'yellow');
            if (nonYellowTypes.length > 0) {
                selectedType = nonYellowTypes[Math.floor(Math.random() * nonYellowTypes.length)];
            } else {
                // 如果没有其他类型（理论上不应该发生），使用第一个可用类型
                selectedType = availableTypes[0];
            }
        }
        
        this.x = Math.random() * (canvas.width - 40) + 20;
        this.y = -30; // 从顶部生成
        this.size = selectedType.size;
        this.color = selectedType.color;
        this.score = selectedType.score;
        this.points = selectedType.points; // 星星的角数
        this.typeId = selectedType.id; // 星星类型ID
        this.rotation = 0;
        this.rotationSpeed = 0.07;
        this.velocityY = 0; // 垂直速度
        
        // 根据关卡和星星类型设置重力（下落速度）
        let baseGravity = CONFIG.GRAVITY * 0.05;
        if (this.typeId === 'yellow') {
            // 黄色星星使用速度倍数
            baseGravity *= levelConfig.yellowStarSpeedMultiplier;
        }
        this.gravity = baseGravity;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        
        // 根据角数绘制不同的星星
        ctx.beginPath();
        if (this.points === 4) {
            // 绘制四角星（十字星）
            for (let i = 0; i < 4; i++) {
                const angle = (i * 2 * Math.PI / 4) - Math.PI / 2;
                const x = Math.cos(angle) * this.size;
                const y = Math.sin(angle) * this.size;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            // 绘制内角
            for (let i = 0; i < 4; i++) {
                const angle = (i * 2 * Math.PI / 4) - Math.PI / 2 + Math.PI / 4;
                const x = Math.cos(angle) * this.size * 0.4;
                const y = Math.sin(angle) * this.size * 0.4;
                ctx.lineTo(x, y);
            }
        } else if (this.points === 5) {
            // 绘制五角星
            for (let i = 0; i < 5; i++) {
                const angle = (i * 4 * Math.PI / 5) - Math.PI / 2;
                const x = Math.cos(angle) * this.size;
                const y = Math.sin(angle) * this.size;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
        } else if (this.points === 6) {
            // 绘制六角星（大卫之星样式）
            for (let i = 0; i < 6; i++) {
                const angle = (i * 2 * Math.PI / 6) - Math.PI / 2;
                const x = Math.cos(angle) * this.size;
                const y = Math.sin(angle) * this.size;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            // 绘制内角形成六角星
            for (let i = 0; i < 6; i++) {
                const angle = (i * 2 * Math.PI / 6) - Math.PI / 2 + Math.PI / 6;
                const x = Math.cos(angle) * this.size * 0.5;
                const y = Math.sin(angle) * this.size * 0.5;
                ctx.lineTo(x, y);
            }
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // 绘制分数
        ctx.fillStyle = '#000';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.score.toString(), 0, 0);
        
        ctx.restore();
    }

    update() {
        // 应用重力
        this.velocityY += this.gravity;
        
        // 更新位置
        this.y += this.velocityY;
        
        // 更新旋转
        this.rotation += this.rotationSpeed;
    }

    checkCollision() {
        const dx = this.x - player.x;
        const dy = this.y - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance < (this.size + Math.max(player.width, player.height) / 2);
    }

    isOffScreen() {
        const groundY = canvas.height - CONFIG.GROUND_OFFSET;
        return this.y > groundY + this.size; // 掉落到地面以下就移除
    }
}

// 障碍物类
class Obstacle {
    constructor() {
        this.height = 40;//障碍物高度
        // 随机生成粉色（扣血）或橙色（不扣血，可站立）
        this.type = Math.random() < 0.5 ? 'pink' : 'orange';
        // 根据类型设置宽度：橙色方块宽度100，粉色方块宽度40
        this.width = this.type === 'orange' ?100: 40;//障碍物宽度
        this.x = canvas.width;//障碍物x坐标
        this.y = canvas.height - CONFIG.GROUND_OFFSET - this.height;//障碍物y坐标（底部对齐地面）
        this.color = this.type === 'pink' ? '#FF69B4' : '#FFA500';//障碍物颜色
        this.speed = CONFIG.OBSTACLE_SPEED;//障碍物移动速度
    }

    update() {
        this.x -= this.speed;//障碍物移动
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        
        // 绘制3D效果的立方体
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.strokeRect(this.x, this.y, this.width, this.height);
        
        // 绘制顶部面（3D效果）
        const offset = 10;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + offset, this.y - offset);
        ctx.lineTo(this.x + this.width + offset, this.y - offset);
        ctx.lineTo(this.x + this.width, this.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // 绘制右侧面
        ctx.beginPath();
        ctx.moveTo(this.x + this.width, this.y);
        ctx.lineTo(this.x + this.width + offset, this.y - offset);
        ctx.lineTo(this.x + this.width + offset, this.y + this.height - offset);
        ctx.lineTo(this.x + this.width, this.y + this.height);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.setLineDash([]);
    }

    checkCollision() {
        // 首先检查水平方向是否有重叠
        const horizontalOverlap = player.x < this.x + this.width &&
                                   player.x + player.width > this.x;
        
        if (!horizontalOverlap) return { hit: false };
        
        // 如果水平方向重叠，检查垂直方向的碰撞类型
        const playerBottom = player.y + player.height;
        const playerTop = player.y;
        const obstacleTop = this.y;
        const obstacleBottom = this.y + this.height;
        const tolerance = 10; // 容差值，允许一定的误差范围
        
        // 检查是否为从上方落在障碍物上
        if (playerBottom >= obstacleTop - tolerance && 
            playerBottom <= obstacleTop + tolerance &&
            playerTop < obstacleTop) {
            // 从上方落在障碍物上
            if (this.type === 'orange') {
                return { hit: true, type: 'top', obstacle: this }; // 橙色方块，可以站立
            } else {
                return { hit: false }; // 粉色方块，从上方不扣血
            }
        }
        
        // 检查垂直方向是否有重叠（侧面碰撞）
        const verticalOverlap = playerTop < obstacleBottom &&
                                 playerBottom > obstacleTop;
        
        // 如果水平和垂直方向都重叠，且不是从上方落下，则判定为侧面碰撞
        if (verticalOverlap) {
            if (this.type === 'pink') {
                return { hit: true, type: 'side' }; // 粉色方块侧面碰撞，扣生命值
            } else {
                return { hit: false }; // 橙色方块侧面不扣血
            }
        }
        
        return { hit: false };
    }
    
    // 检查玩家是否站在障碍物上
    checkStandingOn() {
        if (this.type !== 'orange') return false;
        
        const horizontalOverlap = player.x < this.x + this.width &&
                                   player.x + player.width > this.x;
        
        if (!horizontalOverlap) return false;
        
        const playerBottom = player.y + player.height;
        const obstacleTop = this.y;
        const tolerance = 10;
        
        // 玩家底部在障碍物顶部附近
        return playerBottom >= obstacleTop - tolerance && 
               playerBottom <= obstacleTop + tolerance;
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }
}

// 绘制玩家（使用帧动画）
function drawPlayer() {
    // 确保玩家尺寸有效
    if (player.width <= 0 || player.height <= 0) {
        player.width = 30;
        player.height = 40;
    }
    
    let currentFrameImg = null;
    
    // 根据玩家状态选择对应的帧
    if (!player.onGround && !player.onOrangeObstacle) {
        // 跳跃状态：使用 pri_run_03
        currentFrameImg = playerFrames.jump;
    } else if (Math.abs(player.velocityX) > 0.5) {
        // 移动状态：循环播放 pri_run_01, pri_run_02, pri_run_04
        if (playerFrames.run && playerFrames.run.length > 0) {
            const frameIndex = player.currentFrame % playerFrames.run.length;
            currentFrameImg = playerFrames.run[frameIndex];
        } else {
            currentFrameImg = playerFrames.idle;
        }
    } else {
        // 待机状态：使用 pri_run_01
        currentFrameImg = playerFrames.idle;
    }
    
    // 检查图片是否有效且已加载完成
    const isImageValid = currentFrameImg && 
                         currentFrameImg.complete && 
                         currentFrameImg.naturalWidth > 0 && 
                         currentFrameImg.naturalHeight > 0; // 使用naturalWidth/Height确保图片不是broken状态
    
    // 如果当前帧无效或未加载完成，使用默认绘制
    if (!isImageValid) {
        // 调试信息（仅在第一次绘制时输出，避免控制台刷屏）
        if (!player._debugShown) {
            console.log('使用默认绘制 - 当前帧加载状态:', {
                currentFrameImg: !!currentFrameImg,
                complete: currentFrameImg ? currentFrameImg.complete : false,
                width: currentFrameImg ? currentFrameImg.width : 0,
                height: currentFrameImg ? currentFrameImg.height : 0,
                src: currentFrameImg ? currentFrameImg.src : 'N/A',
                loaded: playerFramesLoaded,
                total: totalFramesToLoad,
                playerPos: { x: player.x, y: player.y, width: player.width, height: player.height }
            });
            player._debugShown = true;
        }
        
        // 绘制默认角色（确保可见）
        ctx.fillStyle = player.color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        
        // 身体
        ctx.fillRect(player.x, player.y + 15, player.width, player.height - 15);
        ctx.strokeRect(player.x, player.y + 15, player.width, player.height - 15);
        
        // 头部（圆形）
        ctx.beginPath();
        ctx.arc(player.x + player.width / 2, player.y + 10, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // 手臂
        ctx.fillRect(player.x - 5, player.y + 20, 5, 15);
        ctx.strokeRect(player.x - 5, player.y + 20, 5, 15);
        ctx.fillRect(player.x + player.width, player.y + 20, 5, 15);
        ctx.strokeRect(player.x + player.width, player.y + 20, 5, 15);
        
        // 腿部
        ctx.fillRect(player.x + 5, player.y + player.height, 8, 10);
        ctx.strokeRect(player.x + 5, player.y + player.height, 8, 10);
        ctx.fillRect(player.x + 17, player.y + player.height, 8, 10);
        ctx.strokeRect(player.x + 17, player.y + player.height, 8, 10);
        return;
    }
    
    // 绘制动画帧
    ctx.save();
    
    try {
        // 根据面向方向翻转图片
        if (!player.facingRight) {
            ctx.translate(player.x + player.width, player.y);
            ctx.scale(-1, 1);
            ctx.drawImage(currentFrameImg, 0, 0, player.width, player.height);
        } else {
            ctx.drawImage(currentFrameImg, player.x, player.y, player.width, player.height);
        }
    } catch (error) {
        // 如果绘制失败，使用默认绘制
        console.warn('玩家图片绘制失败，使用默认绘制:', error);
        ctx.restore();
        // 绘制默认角色
        ctx.fillStyle = player.color;
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        
        // 身体
        ctx.fillRect(player.x, player.y + 15, player.width, player.height - 15);
        ctx.strokeRect(player.x, player.y + 15, player.width, player.height - 15);
        
        // 头部（圆形）
        ctx.beginPath();
        ctx.arc(player.x + player.width / 2, player.y + 10, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // 手臂
        ctx.fillRect(player.x - 5, player.y + 20, 5, 15);
        ctx.strokeRect(player.x - 5, player.y + 20, 5, 15);
        ctx.fillRect(player.x + player.width, player.y + 20, 5, 15);
        ctx.strokeRect(player.x + player.width, player.y + 20, 5, 15);
        
        // 腿部
        ctx.fillRect(player.x + 5, player.y + player.height, 8, 10);
        ctx.strokeRect(player.x + 5, player.y + player.height, 8, 10);
        ctx.fillRect(player.x + 17, player.y + player.height, 8, 10);
        ctx.strokeRect(player.x + 17, player.y + player.height, 8, 10);
        return;
    }
    
    ctx.restore();
}

// 更新玩家
function updatePlayer(deltaTime) {
    // 水平移动
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
        player.velocityX = -CONFIG.PLAYER_SPEED;
        player.facingRight = false;
    } else if (keys['ArrowRight'] || keys['d'] || keys['D']) {
        player.velocityX = CONFIG.PLAYER_SPEED;
        player.facingRight = true;
    } else {
        player.velocityX *= 0.8; // 摩擦力
    }
    
    // 更新动画帧
    const isMoving = Math.abs(player.velocityX) > 0.5;
    const isJumping = !player.onGround && !player.onOrangeObstacle;
    
    if (isJumping) {
        // 跳跃状态：使用 pri_run_03，不更新帧
        player.currentFrame = 0;
        player.frameTimer = 0;
    } else if (isMoving) {
        // 移动状态：循环播放 pri_run_01, pri_run_02, pri_run_04
        player.frameTimer += deltaTime;
        if (player.frameTimer >= player.frameInterval) {
            player.frameTimer = 0;
            player.currentFrame = (player.currentFrame + 1) % playerFrames.run.length;
        }
    } else {
        // 待机状态：使用 pri_run_01，不更新帧
        player.currentFrame = 0;
        player.frameTimer = 0;
    }
    
    // 检查是否站在橙色方块上（在更新位置前检查）
    player.onOrangeObstacle = false;
    for (const obstacle of obstacles) {
        if (obstacle.checkStandingOn()) {
            player.onOrangeObstacle = true;
            player.canDoubleJump = true; // 站在橙色方块上，可以二段跳
            player.hasDoubleJumped = false; // 重置二段跳状态
            break;
        }
    }
    
    // 跳跃逻辑（检测按键按下）
    const jumpKeyPressed = keys['ArrowUp'] || keys['w'] || keys['W'] || keys[' '];
    const jumpKeyJustPressed = jumpKeyPressed && !player.lastJumpKey;
    
    if (jumpKeyJustPressed) {
        if (player.onGround || player.onOrangeObstacle) {
            // 普通跳跃（在地面或橙色方块上）
            player.velocityY = CONFIG.JUMP_STRENGTH;
            player.onGround = false;
            // 如果是从橙色方块跳起，保持canDoubleJump为true，允许二段跳
            if (player.onOrangeObstacle) {
                player.canDoubleJump = true;
                player.hasDoubleJumped = false;
            }
        } else if (player.canDoubleJump && !player.hasDoubleJumped) {
            // 二段跳（从橙色方块跳起后，在空中再次按跳跃键）
            player.velocityY = CONFIG.JUMP_STRENGTH;
            player.hasDoubleJumped = true;
            player.canDoubleJump = false; // 使用完二段跳后，不能再使用
        }
    }
    player.lastJumpKey = jumpKeyPressed;
    
    // 应用重力
    player.velocityY += CONFIG.GRAVITY;
    
    // 更新位置
    player.x += player.velocityX;
    player.y += player.velocityY;
    
    // 边界检测
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > canvas.width) player.x = canvas.width - player.width;
    
    // 重置橙色方块状态
    player.onOrangeObstacle = false;
    
    // 先检查是否站在橙色方块上（优先检查橙色方块，允许在方块上移动）
    let standingOnOrange = false;
    for (const obstacle of obstacles) {
        if (obstacle.type === 'orange' && obstacle.checkStandingOn()) {
            const obstacleTop = obstacle.y;
            // 检查玩家是否在障碍物上方或正在下落并接近障碍物顶部
            if (player.y + player.height >= obstacleTop - 5) { // 添加5像素容差，允许平滑移动
                player.y = obstacleTop - player.height;
                player.velocityY = 0;
                player.onGround = true;
                player.onOrangeObstacle = true;
                player.canDoubleJump = true;
                player.hasDoubleJumped = false;
                standingOnOrange = true;
                break;
            }
        }
    }
    
    // 如果不在橙色方块上，检查地面
    if (!standingOnOrange) {
        const groundY = canvas.height - CONFIG.GROUND_OFFSET;
        if (player.y + player.height >= groundY) {
            player.y = groundY - player.height;
            player.velocityY = 0;
            player.onGround = true;
            player.canDoubleJump = false;
            player.hasDoubleJumped = false;
        } else {
            player.onGround = false;
        }
    }
}

// 生成星星
function spawnStar() {
    // 确保屏幕上至少保持最小数量的星星
    const starsOnScreen = stars.filter(star => star.y < canvas.height - CONFIG.GROUND_OFFSET).length;
    if (starsOnScreen < CONFIG.MIN_STARS_ON_SCREEN) {
        // 如果星星数量不足，强制生成
        stars.push(new Star());
    } else if (Math.random() < CONFIG.STAR_SPAWN_RATE) {
        // 否则按概率生成
        stars.push(new Star());
    }
}

// 生成障碍物
function spawnObstacle() {
    if (Math.random() < CONFIG.OBSTACLE_SPAWN_RATE) {
        obstacles.push(new Obstacle());
    }
}

// 更新星星
function updateStars() {
    for (let i = stars.length - 1; i >= 0; i--) {
        const star = stars[i];
        star.update();
        star.draw();
        
        if (star.checkCollision()) {
            gameState.score += star.score;
            // 如果是黄色星星，增加计数
            if (star.typeId === 'yellow') {
                gameState.yellowStarCount++;
            }
            stars.splice(i, 1);
            updateScoreDisplay();
        } else if (star.isOffScreen()) {
            // 星星掉落到地面以下，移除它
            stars.splice(i, 1);
        }
    }
}

// 更新障碍物
function updateObstacles() {
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.update();
        obstacle.draw();
        
        const collision = obstacle.checkCollision();
        if (collision.hit) {
            if (collision.type === 'side') {
                // 粉色方块侧面碰撞，扣生命值
                gameState.health--;
                obstacles.splice(i, 1);
                // updateHealthDisplay(); // UI中不再显示生命值
                
                if (gameState.health <= 0) {
                    endGame(false, '生命值耗尽！');
                }
            }
            // 橙色方块顶部碰撞不处理，由玩家更新逻辑处理
        } else if (obstacle.isOffScreen()) {
            obstacles.splice(i, 1);
        }
    }
}

// 更新UI显示
function updateScoreDisplay() {
    const levelConfig = getCurrentLevelConfig();
    
    // 更新关卡显示
    const levelDisplay = document.getElementById('level-display');
    if (levelDisplay) levelDisplay.textContent = gameState.currentLevel;
    
    // 更新分数显示
    document.getElementById('current-score').textContent = gameState.score;
    const targetScore = levelConfig.targetScore;
    const targetScoreDisplay = document.getElementById('target-score-display');
    const targetScoreInLine = document.getElementById('target-score');
    if (targetScoreDisplay) targetScoreDisplay.textContent = targetScore;
    if (targetScoreInLine) targetScoreInLine.textContent = targetScore;
    
    // 更新黄色星星收集进度
    const yellowStarRequirement = document.getElementById('yellow-star-requirement');
    const yellowStarCount = document.getElementById('yellow-star-count');
    const yellowStarTarget = document.getElementById('yellow-star-target');
    
    if (levelConfig.yellowStarRequirement > 0) {
        // 显示黄色星星要求
        if (yellowStarRequirement) yellowStarRequirement.style.display = 'block';
        if (yellowStarCount) yellowStarCount.textContent = gameState.yellowStarCount;
        if (yellowStarTarget) yellowStarTarget.textContent = levelConfig.yellowStarRequirement;
    } else {
        // 隐藏黄色星星要求
        if (yellowStarRequirement) yellowStarRequirement.style.display = 'none';
    }
}

function updateHealthDisplay() {
    const heartsContainer = document.getElementById('hearts');
    heartsContainer.innerHTML = '';
    for (let i = 0; i < CONFIG.MAX_HEALTH; i++) {
        const heart = document.createElement('span');
        heart.className = `heart ${i < gameState.health ? 'filled' : 'empty'}`;
        heart.textContent = '❤';
        heartsContainer.appendChild(heart);
    }
}

function updateTimerDisplay() {
    document.getElementById('timer').textContent = Math.ceil(gameState.timeLeft);
}

// 游戏结束
function endGame(won, message) {
    gameState.isPlaying = false;
    const overlay = document.getElementById('game-overlay');
    const result = document.getElementById('game-result');
    const msg = document.getElementById('game-message');
    
    overlay.classList.add('show');
    result.textContent = won ? '🎉 胜利！' : '😢 失败！';
    result.style.color = won ? '#27ae60' : '#e74c3c';
    msg.textContent = message;
    
    // 停止背景音乐
    bgMusic.pause();
    bgMusic.currentTime = 0; // 重置到开头
}

// 检查游戏状态
function checkGameState() {
    const levelConfig = getCurrentLevelConfig();
    
    // 检查胜利条件
    const scoreMet = gameState.score >= levelConfig.targetScore;
    const yellowStarMet = gameState.yellowStarCount >= levelConfig.yellowStarRequirement;
    
    if (scoreMet && yellowStarMet) {
        // 检查是否还有下一关
        if (gameState.currentLevel < LEVELS.length) {
            // 进入下一关
            nextLevel();
        } else {
            // 所有关卡完成
            endGame(true, `恭喜！你完成了所有关卡！总用时 ${Math.ceil(CONFIG.TIME_LIMIT - gameState.timeLeft)} 秒`);
        }
        return;
    }
    
    // 检查时间
    if (gameState.timeLeft <= 0) {
        let message = `时间到！你的分数是 ${gameState.score}/${levelConfig.targetScore}`;
        if (levelConfig.yellowStarRequirement > 0) {
            message += `，收集了 ${gameState.yellowStarCount}/${levelConfig.yellowStarRequirement} 颗黄色星星`;
        }
        endGame(false, message);
        return;
    }
}

// 进入下一关
function nextLevel() {
    gameState.currentLevel++;
    gameState.score = 0;
    gameState.yellowStarCount = 0;
    gameState.timeLeft = CONFIG.TIME_LIMIT;
    gameState.health = CONFIG.MAX_HEALTH;
    gameState.lastTime = performance.now(); // 重置时间戳，确保时间计算正确
    
    // 重置对话状态
    gameState.npcDialogShown = false;
    gameState.npcDialogStartTime = 0;
    
    // 清空游戏对象
    stars.length = 0;
    obstacles.length = 0;
    
    // 重置玩家位置
    player.x = 50;
    const groundY = canvas.height - CONFIG.GROUND_OFFSET;
    player.y = groundY - player.height;
    player.velocityX = 0;
    player.velocityY = 0;
    player.onGround = true;
    player.onOrangeObstacle = false;
    player.canDoubleJump = false;
    player.hasDoubleJumped = false;
    
    // 更新UI
    updateScoreDisplay();
    updateTimerDisplay();
    layoutNpc();
    
    // 开始播放NPC对话（第二关和第三关）
    startNpcDialog();
    
    // 确保游戏循环继续
    if (!gameState.isPlaying) {
        gameState.isPlaying = true;
    }
}

// 游戏主循环
function gameLoop(timestamp) {
    if (!gameState.isPlaying || gameState.isPaused) return;
    
    const deltaTime = timestamp - gameState.lastTime;
    gameState.lastTime = timestamp;
    
    // 更新倒计时
    gameState.timeLeft -= deltaTime / 1000;
    updateTimerDisplay();
    
    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 绘制背景图片
    if (bgImage.complete && bgImage.width > 0 && bgImage.height > 0) {
        // 如果图片已加载且有效，绘制背景（平铺或拉伸以适应canvas）
        try {
            ctx.drawImage(bgImage, 0, 0, canvas.width, canvas.height);
        } catch (error) {
            // 如果绘制失败，使用默认背景色
            console.warn('背景图片绘制失败，使用默认背景:', error);
            ctx.fillStyle = '#87CEEB';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
    } else {
        // 如果图片未加载完成，使用默认背景色
        ctx.fillStyle = '#87CEEB';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 绘制NPC（狐狸）
    drawNpc();
    
    // 绘制地面（已隐藏）
    // ctx.fillStyle = '#8B4513';
    // ctx.fillRect(0, canvas.height - 100, canvas.width, 100);
    // ctx.strokeStyle = '#654321';
    // ctx.lineWidth = 2;
    // ctx.strokeRect(0, canvas.height - 100, canvas.width, 100);
    
    // 更新和绘制游戏对象
    updatePlayer(deltaTime);
    drawPlayer();
    
    spawnStar();
    updateStars();
    
    spawnObstacle();
    updateObstacles();
    
    // 检查游戏状态
    checkGameState();

    // 更新NPC对话气泡（DOM覆盖层）
    updateNpcDialog();
    
    requestAnimationFrame(gameLoop);
}

// 初始化游戏
function initGame() {
    // 重置游戏状态
    gameState.currentLevel = 1;
    gameState.score = 0;
    gameState.yellowStarCount = 0;
    gameState.timeLeft = CONFIG.TIME_LIMIT;
    gameState.health = CONFIG.MAX_HEALTH;
    gameState.isPlaying = false; // 不自动开始游戏，等待用户点击"开始游戏"
    gameState.isPaused = false;
    gameState.lastTime = performance.now();
    
    // 清空游戏对象
    stars.length = 0;
    obstacles.length = 0;
    
    // 重置玩家位置
    player.x = 50;
    // 确保玩家尺寸有效
    if (player.width <= 0) player.width = 30;
    if (player.height <= 0) player.height = 40;
    const groundY = canvas.height - CONFIG.GROUND_OFFSET;
    player.y = groundY - player.height;
    player.velocityX = 0;
    player.velocityY = 0;
    player.onGround = true;
    player.onOrangeObstacle = false;
    player.canDoubleJump = false;
    player.hasDoubleJumped = false;
    player.lastJumpKey = false;
    // 重置动画属性
    player.currentFrame = 0;
    player.frameTimer = 0;
    player.facingRight = true;
    player._debugShown = false; // 重置调试标志
    
    // 重置对话状态
    gameState.npcDialogShown = false;
    gameState.npcDialogStartTime = 0;
    
    // 更新UI
    updateScoreDisplay();
    updateTimerDisplay();
    layoutNpc();
    
    // 第一关不显示对话，第二关和第三关自动触发
    if (gameState.currentLevel > 1) {
        startNpcDialog();
    } else {
        // 第一关直接标记为已显示，避免显示对话
        gameState.npcDialogShown = true;
    }
    
    // 隐藏游戏结束界面和暂停弹窗
    document.getElementById('game-overlay').classList.remove('show');
    document.getElementById('pause-overlay').classList.remove('show');
    
    // 显示开始界面
    const startScreen = document.getElementById('start-screen-overlay');
    if (startScreen) {
        startScreen.classList.remove('hidden');
    }
    
    // 不自动开始游戏循环，等待用户点击"开始游戏"
}

// 事件监听
document.getElementById('restart-btn').addEventListener('click', () => {
    initGame(); // initGame会显示开始界面，不自动开始游戏
});

// 暂停按钮
document.getElementById('pause-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (gameState.isPlaying && !gameState.isPaused) {
        gameState.isPaused = true;
        document.getElementById('pause-overlay').classList.add('show');
        // 暂停背景音乐
        bgMusic.pause();
    }
});

// 点击暂停弹窗空白处继续游戏
document.getElementById('pause-overlay').addEventListener('click', () => {
    if (gameState.isPlaying && gameState.isPaused) {
        gameState.isPaused = false;
        document.getElementById('pause-overlay').classList.remove('show');
        gameState.lastTime = performance.now();
        // 继续播放背景音乐
        bgMusic.play().catch(err => {
            console.warn('背景音乐播放失败:', err);
        });
        requestAnimationFrame(gameLoop);
    }
});

// 退出按钮
document.getElementById('exit-btn').addEventListener('click', () => {
    gameState.isPlaying = false;
    gameState.isPaused = false;
    document.getElementById('pause-overlay').classList.remove('show');
    document.getElementById('game-overlay').classList.add('show');
    document.getElementById('game-result').textContent = '游戏已退出';
    document.getElementById('game-result').style.color = '#333';
    document.getElementById('game-message').textContent = '点击"重新开始"继续游戏';
    // 停止背景音乐
    bgMusic.pause();
    bgMusic.currentTime = 0; // 重置到开头
});

// 开始游戏函数
function startGame() {
    // 隐藏开始界面
    const startScreen = document.getElementById('start-screen-overlay');
    if (startScreen) {
        startScreen.classList.add('hidden');
    }
    
    // 设置游戏状态为进行中
    gameState.isPlaying = true;
    gameState.lastTime = performance.now();
    
    // 播放背景音乐
    bgMusic.play().catch(err => {
        console.warn('背景音乐播放失败（可能需要用户交互）:', err);
    });
    
    // 开始游戏循环
    requestAnimationFrame(gameLoop);
}

// 开始游戏按钮事件监听
document.addEventListener('DOMContentLoaded', () => {
    const startGameBtn = document.getElementById('start-game-btn');
    if (startGameBtn) {
        startGameBtn.addEventListener('click', () => {
            startGame();
        });
    }
});

// 页面加载完成后初始化
window.addEventListener('load', () => {
    initGame();
});



