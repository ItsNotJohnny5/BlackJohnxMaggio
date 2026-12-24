let balance = localStorage.getItem("blackjackBalance") !== null
    ? parseInt(localStorage.getItem("blackjackBalance"))
    : 1000;
let deckId = "";

let playerCards = [];
let dealerCards = [];
let secondHand = [];
let secondHandActive = false;
let splitUsed = false;
let firstHandFinished = false;
let secondHandFinished = false;
let firstHandScore = 0;

let currentBet = 0;
let gameActive = false;
let resultShown = false;
let busy = false;
let activeHand = 1;

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function updateBalance() {

    // Salva i crediti nella Local Storage
    localStorage.setItem("blackjackBalance", balance);

    // Aggiorna il saldo visualizzato
    document.getElementById("balance").innerHTML =
        "🪙 " + balance.toLocaleString("it-IT") + " CREDITI";

    // Mostra la ricarica se i crediti sono insufficienti
    document.getElementById("rechargeBtn").style.display =
        balance < 10 ? "block" : "none";
}

function setBet(value) {
    document.getElementById("bet").value = value;
}

function allIn() {
    if (balance >= 10) {
        document.getElementById("bet").value = balance;
    }
}

function recharge() {
    if (balance < 10) {
        balance += 1000;
        updateBalance();
        alert("Hai ricevuto 1.000 crediti!");
    }
}

async function createDeck() {
    let response = await fetch(
        "https://deckofcardsapi.com/api/deck/new/shuffle/?deck_count=1"
    );

    let data = await response.json();

    if (!data.success) {
        throw new Error("Impossibile creare il mazzo");
    }

    deckId = data.deck_id;
}

async function drawCards(number) {
    let response = await fetch(
        `https://deckofcardsapi.com/api/deck/${deckId}/draw/?count=${number}`
    );

    let data = await response.json();

    if (!data.success || data.cards.length !== number) {
        throw new Error("Impossibile pescare le carte");
    }

    return data.cards;
}

function calculateScore(cards) {
    let score = 0;
    let aces = 0;

    for (let i = 0; i < cards.length; i++) {
        let value = cards[i].value;

        if (value === "ACE") {
            score += 11;
            aces++;
        } else if (
            value === "KING" ||
            value === "QUEEN" ||
            value === "JACK"
        ) {
            score += 10;
        } else {
            score += parseInt(value);
        }
    }

    while (score > 21 && aces > 0) {
        score -= 10;
        aces--;
    }

    return score;
}

function createCardBack() {
    let card = document.createElement("div");
    card.className = "card-back";
    card.innerHTML = "♠";
    return card;
}

function createCardImage(cardData) {
    let card = document.createElement("img");

    card.src = cardData.image;
    card.className = "playing-card card-flip";
    card.alt = cardData.value + " di " + cardData.suit;

    return card;
}

function displayCards() {
    let playerArea = document.getElementById("playerCards");
    let dealerArea = document.getElementById("dealerCards");
    let secondArea = document.getElementById("secondHandCards");

    playerArea.innerHTML = "";
    dealerArea.innerHTML = "";
    secondArea.innerHTML = "";

    // Prima mano
    for (let i = 0; i < playerCards.length; i++) {
        playerArea.appendChild(createCardImage(playerCards[i]));
    }

    // Banco
    for (let i = 0; i < dealerCards.length; i++) {
        if (i === 1 && gameActive) {
            dealerArea.appendChild(createCardBack());
        } else {
            dealerArea.appendChild(createCardImage(dealerCards[i]));
        }
    }

    // Seconda mano
    for (let i = 0; i < secondHand.length; i++) {
        secondArea.appendChild(createCardImage(secondHand[i]));
    }

    let splitButton = document.getElementById("splitBtn");

    if (splitButton) {
        if (gameActive && canSplit()) {
            splitButton.style.display = "inline-block";
        } else {
            splitButton.style.display = "none";
        }
    }

    updateScores();
}

function canSplit() {
    if (playerCards.length !== 2) return false;
    if (splitUsed) return false;

    let first = playerCards[0].value;
    let second = playerCards[1].value;

    // Considera uguali anche K, Q e J
    function cardValue(value) {
        if (value === "KING" || value === "QUEEN" || value === "JACK") {
            return "10";
        }
        return value;
    }

    return cardValue(first) === cardValue(second);
}

function updateScores() {
    document.getElementById("playerScore").innerHTML =
        "Punteggio: " + calculateScore(playerCards);

    document.getElementById("dealerScore").innerHTML =
        "Punteggio: " +
        (gameActive
            ? calculateScore([dealerCards[0]])
            : calculateScore(dealerCards));

    document.getElementById("secondHandScore").innerHTML =
        "Punteggio: " + calculateScore(secondHand);
}

async function animateDraw(cardData, areaId) {
    let area = document.getElementById(areaId);

    // Prima compare il dorso
    let cardBack = createCardBack();
    area.appendChild(cardBack);

    await wait(350);

    // Poi viene girata la carta
    let cardImage = createCardImage(cardData);
    area.replaceChild(cardImage, cardBack);

    await wait(350);
}

async function playGame() {
    resultShown = false;
    if (gameActive || busy) return;

    let bet = parseInt(document.getElementById("bet").value);

    if (
        isNaN(bet) ||
        !Number.isInteger(bet) ||
        bet < 10 ||
        bet > balance
    ) {
        alert("Inserisci una puntata valida!");
        return;
    }
    secondHand = [];
    splitUsed = false;
    activeHand = 1;

    firstHandFinished = false;
    secondHandFinished = false;

    document.getElementById("secondHandArea").style.display = "none";

    busy = true;

    let button = document.querySelector("#betArea .play-btn");
    button.disabled = true;

    try {
        await createDeck();

        let cards = await drawCards(4);

        playerCards = [cards[0], cards[1]];
        dealerCards = [cards[2], cards[3]];

        currentBet = bet;
        balance -= currentBet;

        gameActive = true;

        document.getElementById("betArea").style.display = "none";
        document.getElementById("resultScreen").style.display = "none";
        document.getElementById("gameArea").style.display = "block";
        document.getElementById("gameActions").style.display = "flex";

        document.getElementById("hitBtn").disabled = false;
        document.getElementById("standBtn").disabled = false;

        updateBalance();
        displayCards();

        checkBlackjack();

    } catch (error) {
        alert("Errore durante la creazione della partita. Riprova.");
        console.error(error);
    } finally {
        busy = false;
        button.disabled = false;
    }

    secondHand = [];
    splitUsed = false;
    activeHand = 1;

    firstHandFinished = false;
    secondHandFinished = false;

    document.getElementById("secondHandArea").style.display = "none";
}

function checkBlackjack() {
    let playerScore = calculateScore(playerCards);
    let dealerScore = calculateScore(dealerCards);

    if (playerScore === 21 && dealerScore === 21) {
        endGame("PAREGGIO!", "Entrambi avete Blackjack.", "draw");
    } else if (playerScore === 21) {
        endGame("BLACKJACK!", "Hai ottenuto 21 con le prime due carte!", "blackjack");
    } else if (dealerScore === 21) {
        endGame("HAI PERSO!", "Il banco ha Blackjack.", "lose");
    }
}

async function hit() {
    if (!gameActive || busy) return;

    busy = true;
    setActionButtons(true);

    try {
        let cards = await drawCards(1);

        if (activeHand === 1) {
            playerCards.push(cards[0]);
            await animateDraw(cards[0], "playerCards");
        } else {
            secondHand.push(cards[0]);
            await animateDraw(cards[0], "secondHandCards");
        }

        updateScores();

        let score = activeHand === 1
            ? calculateScore(playerCards)
            : calculateScore(secondHand);

        if (score >= 21) {
            if (splitUsed) {
                await nextSplitHand();
            } else if (score > 21) {
                endGame("HAI PERSO!", "Hai sballato con " + score + " punti!", "lose");
            } else {
                await dealerTurn();
            }
        }

    } catch (error) {
        console.error(error);
    } finally {
        busy = false;
        setActionButtons(false);
    }
}

async function stand() {
    if (!gameActive || busy) return;

    busy = true;
    setActionButtons(true);

    try {
        if (splitUsed) {
            await nextSplitHand();
        } else {
            await dealerTurn();
        }

    } catch (error) {
        alert("Errore durante il turno.");
        console.error(error);
    } finally {
        busy = false;
        setActionButtons(false);
    }
}

async function doubleDown() {
    if (!gameActive || busy) return;

    let bet = currentBet;

    if (balance < bet) {
        alert("Non hai abbastanza crediti per raddoppiare.");
        return;
    }

    busy = true;
    setActionButtons(true);

    try {
        balance -= bet;
        currentBet += bet;

        updateBalance();

        let cards = await drawCards(1);

        playerCards.push(cards[0]);

        await animateDraw(cards[0], "playerCards");

        updateScores();

        let score = calculateScore(playerCards);

        if (score > 21) {
            endGame("HAI PERSO!", "Hai superato 21. Vince il banco.", "lose");
        } else {
            await dealerTurn();
        }

    } catch (error) {
        alert("Errore durante il raddoppio.");
        console.error(error);
    } finally {
        busy = false;
        setActionButtons(false);
    }
}

async function splitHand() {
    if (!gameActive || busy || !canSplit()) return;

    if (balance < currentBet) {
        alert("Non hai abbastanza crediti per dividere la mano.");
        return;
    }

    busy = true;
    setActionButtons(true);

    try {
        balance -= currentBet;
        updateBalance();

        secondHand = [playerCards.pop()];

        splitUsed = true;
        activeHand = 1;

        firstHandFinished = false;
        secondHandFinished = false;

        let cards = await drawCards(2);

        playerCards.push(cards[0]);
        secondHand.push(cards[1]);

        document.getElementById("secondHandArea").style.display = "block";

        displayCards();

    } catch (error) {
        alert("Errore durante lo split.");
        console.error(error);
    } finally {
        busy = false;
        setActionButtons(false);
    }
}

async function nextSplitHand() {
    if (!splitUsed) {
        await dealerTurn();
        return;
    }

    if (activeHand === 1) {
        firstHandFinished = true;
        activeHand = 2;

        alert("Ora giochi la MANO 2!");

        return;
    }

    secondHandFinished = true;

    await dealerTurn();
}

async function dealerTurn() {
    if (!gameActive) return;

    gameActive = false;

    displayCards();
    await wait(700);

    let dealerScore = calculateScore(dealerCards);

    while (dealerScore < 17) {
        let cards = await drawCards(1);

        dealerCards.push(cards[0]);

        await animateDraw(cards[0], "dealerCards");

        updateScores();

        dealerScore = calculateScore(dealerCards);
    }

    if (splitUsed) {
        finishSplitGame();
        return;
    }

    let playerScore = calculateScore(playerCards);

    if (playerScore > 21) {
        endGame("HAI PERSO!", "Hai sballato!", "lose");
    } else if (dealerScore > 21) {
        endGame("HAI VINTO!", "Il banco ha sballato!", "win");
    } else if (playerScore > dealerScore) {
        endGame("HAI VINTO!", "Hai battuto il banco!", "win");
    } else if (playerScore < dealerScore) {
        endGame("HAI PERSO!", "Il banco ha un punteggio superiore.", "lose");
    } else {
        endGame("PAREGGIO!", "Avete ottenuto lo stesso punteggio.", "draw");
    }
}

function finishSplitGame() {
    let dealerScore = calculateScore(dealerCards);
    let score1 = calculateScore(playerCards);
    let score2 = calculateScore(secondHand);

    let wins = 0;
    let draws = 0;
    let losses = 0;

    // Controllo prima mano
    if (score1 > 21) {
        losses++;
    } else if (dealerScore > 21 || score1 > dealerScore) {
        wins++;
        balance += currentBet * 2;
    } else if (score1 === dealerScore) {
        draws++;
        balance += currentBet;
    } else {
        losses++;
    }

    // Controllo seconda mano
    if (score2 > 21) {
        losses++;
    } else if (dealerScore > 21 || score2 > dealerScore) {
        wins++;
        balance += currentBet * 2;
    } else if (score2 === dealerScore) {
        draws++;
        balance += currentBet;
    } else {
        losses++;
    }

    updateBalance();

    document.getElementById("gameArea").style.display = "none";
    document.getElementById("resultScreen").style.display = "block";

    document.getElementById("resultTitle").innerHTML =
        wins === 2 ? "DOPPIA VITTORIA!" :
        losses === 2 ? "HAI PERSO ENTRAMBE!" :
        "PARTITA TERMINATA!";

    document.getElementById("resultMessage").innerHTML =
        "Vittorie: " + wins +
        " | Pareggi: " + draws +
        " | Sconfitte: " + losses;

    document.getElementById("resultIcon").innerHTML =
        wins > losses ? "♛" : "♠";

    document.getElementById("finalPlayerScore").innerHTML =
        "MANO 1: " + score1 + " | MANO 2: " + score2;

    document.getElementById("finalDealerScore").innerHTML =
        "BANCO: " + dealerScore;

    currentBet = 0;
}

function setActionButtons(disabled) {
    document.getElementById("hitBtn").disabled = disabled;
    document.getElementById("standBtn").disabled = disabled;
}

function endGame(title, message, result) {
    if (resultShown) return;

    resultShown = true;
    gameActive = false;

    let playerScore = calculateScore(playerCards);
    let dealerScore = calculateScore(dealerCards);

    // Controllo di sicurezza dei risultati
    if (playerScore > 21) {
        title = "HAI PERSO!";
        message = "Hai sballato con " + playerScore + " punti!";
        result = "lose";
    }

    // Pagamento della vincita
    if (result === "win") {
        balance += currentBet * 2;
    } else if (result === "blackjack") {
        balance += currentBet * 2.5;
    } else if (result === "draw") {
        balance += currentBet;
    }

    updateBalance();

    document.getElementById("gameArea").style.display = "none";
    document.getElementById("resultScreen").style.display = "block";

    document.getElementById("resultTitle").innerHTML = title;
    document.getElementById("resultMessage").innerHTML = message;

    document.getElementById("resultIcon").innerHTML =
        result === "win" || result === "blackjack" ? "♛" :
        result === "draw" ? "♠" : "♟";

    document.getElementById("finalPlayerScore").innerHTML =
        "TU: " + playerScore;

    document.getElementById("finalDealerScore").innerHTML =
        "BANCO: " + dealerScore;
}

function backToBet() {
    playerCards = [];
    dealerCards = [];
    secondHand = [];

    secondHandActive = false;
    splitUsed = false;
    firstHandFinished = false;
    secondHandFinished = false;

    document.getElementById("secondHandArea").style.display = "none";

    document.getElementById("resultScreen").style.display = "none";
    document.getElementById("gameArea").style.display = "none";
    document.getElementById("betArea").style.display = "block";

    // Mantiene la puntata precedente
    document.getElementById("bet").value = Math.min(currentBet || 10, balance);

    updateBalance();
}


updateBalance();