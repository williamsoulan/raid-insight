const logUrl = document.querySelector('#log-url');
const importBtn = document.querySelector('.import-btn');
const message = document.querySelector('.input-message');

importBtn.addEventListener('click', (event) => {
    event.preventDefault();

    const rawInput = logUrl.value.trim();
    const regex = /^https?:\/\/(www\.)?classic\.warcraftlogs\.com\/reports\/([a-zA-Z0-9]{16})(?:\?.*)?$/;
    const match = rawInput.match(regex);

    message.textContent = "";

    if (!match) {
        message.textContent = "Please enter a valid Warcraft Logs URL.";
        return;
    }

    const reportId = match[2];

    window.location.href = `/reports/${reportId}`;

});

