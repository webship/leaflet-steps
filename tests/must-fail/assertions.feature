@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test app is not, at its last step. tests/check-must-fail.js runs them and checks that
  each one fails with the message of its description and a hint, so that a step that would pass anywhere is caught.
  They change nothing the app keeps: the app keeps nothing, and every page starts from the same view when it loads.

  Scenario: A map that is not on the page
    Fails with: The page shows no map "Store finder".
    Given I am on "/"
    Then the "Store finder" map should be shown

  Scenario: A page with two maps and no name
    Fails with: The page shows 2 maps; the step names none.
    Given I am on "/two-maps.html"
    Then the map should be shown

  Scenario: The count of maps
    Fails with: Expected the page to show 2 maps, but it shows 1: "Capitals of Europe".
    Given I am on "/"
    Then the page should show 2 maps

  Scenario: Credits the map does not show
    Fails with: Expected the credits of the map to read "Dark tiles". They read
    Given I am on "/"
    Then the credits of the map should read "Dark tiles"

  Scenario: A zoom level the map is not at
    Fails with: Expected the zoom level of the map to be 6, but it is 4.
    Given I am on "/"
    Then the zoom level of the map should be 6

  Scenario: Zooming out past the farthest level
    Fails with: Zooming out on the map is unavailable after 1 time.
    Given I am on "/"
    When I zoom out on the map 2 times

  Scenario: Zooming in that is available
    Fails with: Expected zooming in on the map not to be available, but it is available.
    Given I am on "/"
    Then zooming in on the map should not be available

  Scenario: The count of markers
    Fails with: Expected the map to show 5 markers, but it shows 6
    Given I am on "/"
    Then the map should have 5 markers

  Scenario: The count of markers in view
    Fails with: Expected the view of the map to show 6 markers, but it shows 1: "Paris".
    Given I am on "/"
    When I press "Show Paris"
    Then the map view should show 6 markers

  Scenario: A marker the map does not have
    Fails with: The map has no marker "Lisbon".
    Given I am on "/"
    Then the map should have the markers "Paris, Lisbon"

  Scenario: A marker out of view
    Fails with: Expected the view of the map to show the marker "London", but it is out of view.
    Given I am on "/"
    When I press "Show Rome"
    Then the map view should show the marker "London"

  Scenario: A click on a marker out of view
    Fails with: The marker "Madrid" is out of the view of the map.
    Given I am on "/"
    When I press "Show Rome"
    And I click the marker "Madrid"

  Scenario: A tooltip that is not shown
    Fails with: Expected the map to show the tooltip "Paris, a capital". It shows the tooltips "Rome, a capital".
    Given I am on "/"
    When I point at the marker "Rome"
    Then the map should show the tooltip "Paris, a capital"

  Scenario: A popup that is not open
    Fails with: Expected the map to show a popup, but it shows none.
    Given I am on "/"
    Then the map should show a popup

  Scenario: Text the popup does not read
    Fails with: Expected the popup to read "Capital of Italy". It reads "Paris Capital of France, on the Seine.".
    Given I am on "/"
    When I open the popup of the marker "Paris"
    Then the popup should read "Capital of Italy"

  Scenario: The heading of a popup
    Fails with: Expected the popup to have the heading "Rome". Its heading is "Paris".
    Given I am on "/"
    When I open the popup of the marker "Paris"
    Then the popup should have the heading "Rome"

  Scenario: A base layer the control does not offer
    Fails with: The layers control of the map has no base layer "Satellite".
    Given I am on "/"
    When I choose the "Satellite" base layer

  Scenario: A layer that is not a base layer
    Fails with: The layers control of the map has no base layer "Rivers".
    Given I am on "/"
    Then the "Rivers" base layer should be chosen

  Scenario: A base layer that is not chosen
    Fails with: Expected the "Dark" base layer to be chosen, but it is not chosen.
    Given I am on "/"
    Then the "Dark" base layer should be chosen

  Scenario: A layer that is off
    Fails with: Expected the "Mountain ranges" layer to be on, but it is off.
    Given I am on "/"
    Then the "Mountain ranges" layer should be on

  Scenario: The base layers in another order
    Fails with: Expected the map to offer the base layers "Dark", "Light", in that order. It offers "Light", "Dark".
    Given I am on "/"
    Then the map should offer the base layers "Dark, Light"

  Scenario: The count of shapes
    Fails with: Expected the map to have 5 shapes, but it has 2: "Danube", "Rhine".
    Given I am on "/"
    Then the map should have 5 shapes

  Scenario: A shape whose layer is off
    Fails with: The map has no shape "Alps".
    Given I am on "/"
    When I click the shape "Alps"

  Scenario: A shape out of view
    Fails with: Expected the view of the map to show the shape "Rhine", but it does not.
    Given I am on "/"
    When I press "Show Rome"
    Then the map view should show the shape "Rhine"

  Scenario: A place out of view
    Fails with: Expected the view of the map to show the place 51.5074, -0.1278. It shows
    Given I am on "/"
    When I press "Show Rome"
    Then the map view should show the place 51.5074, -0.1278

  Scenario: A centre the map is not on
    Fails with: Expected the map to be centred on 48.8566, 2.3522. It is centred on 47.5000, 7.0000, zoom level 4.
    Given I am on "/"
    Then the map should be centred on 48.8566, 2.3522

  Scenario: A map dragged away from a marker
    Fails with: Expected the view of the "Paris sights" map to show the marker "Notre-Dame", but it is out of view.
    Given I am on "/two-maps.html"
    When I drag the "Paris sights" map 300 pixels to the right
    Then the "Paris sights" map view should show the marker "Notre-Dame"
